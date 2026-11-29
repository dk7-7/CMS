import io
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import fitz  # PyMuPDF
from fastapi import HTTPException, UploadFile, status
from supabase import Client

from app.ai.gemini import get_embedding, get_genai_client
from app.core.config import get_settings
from app.core.events import event_bus
from app.core.supabase import get_admin_client
from app.schemas.cms import RagAnswerResponse, RagSource

logger = logging.getLogger(__name__)
settings = get_settings()


class DocumentService:
    @staticmethod
    def extract_text_chunks_from_pdf(file_bytes: bytes, chunk_size: int = 600, overlap: int = 100) -> List[Dict[str, Any]]:
        """Extracts text per page from PDF using PyMuPDF and produces overlapping chunks."""
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        chunks = []
        chunk_idx = 0

        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text() or ""
            words = text.split()
            if not words:
                continue

            # Sliding window over words
            step = chunk_size - overlap
            for i in range(0, len(words), step):
                chunk_text = " ".join(words[i : i + chunk_size])
                if len(chunk_text.strip()) > 30:
                    chunks.append({
                        "chunk_index": chunk_idx,
                        "page": page_num + 1,
                        "text": chunk_text,
                    })
                    chunk_idx += 1
        return chunks

    @staticmethod
    async def index_document(
        client: Client,
        owner_id: str,
        media_id: str,
        filename: str,
        file_bytes: bytes,
    ) -> Dict[str, Any]:
        """Indexes PDF document: extracts text, generates embeddings with Gemini, and saves to chunks table."""
        # 1. Create documents record
        now = datetime.now(timezone.utc).isoformat()
        doc_res = client.table("documents").insert({
            "media_id": media_id,
            "owner_id": owner_id,
            "status": "indexing",
            "page_count": 0,
            "created_at": now,
        }).execute()
        
        if not doc_res.data:
            raise HTTPException(status_code=500, detail="Failed to register document")
        document = doc_res.data[0]
        doc_id = document["id"]

        try:
            chunks_raw = DocumentService.extract_text_chunks_from_pdf(file_bytes)
            admin_client = get_admin_client()

            # Batch embed and insert
            chunk_rows = []
            for item in chunks_raw:
                vec = await get_embedding(item["text"])
                if vec:
                    chunk_rows.append({
                        "document_id": doc_id,
                        "chunk_index": item["chunk_index"],
                        "page": item["page"],
                        "text": item["text"],
                        "embedding": vec,
                        "created_at": now,
                    })

            if chunk_rows:
                admin_client.table("chunks").insert(chunk_rows).execute()

            # Update document status to indexed
            client.table("documents").update({
                "status": "indexed",
                "page_count": max((c["page"] for c in chunks_raw), default=1)
            }).eq("id", doc_id).execute()

            await event_bus.emit("knowledge.indexed", actor=owner_id, entity="document", entity_id=doc_id)
            return {"document_id": doc_id, "status": "indexed", "chunk_count": len(chunk_rows)}
        except Exception as e:
            logger.error("Document indexing error: %s", e)
            client.table("documents").update({"status": "failed"}).eq("id", doc_id).execute()
            raise HTTPException(status_code=500, detail=f"Indexing failed: {e}")

    @staticmethod
    async def ask_question(
        client: Client,
        question: str,
        document_id: Optional[str] = None,
        min_similarity: float = 0.5,
        top_k: int = 5,
    ) -> RagAnswerResponse:
        """Grounded RAG Q&A using match_chunks RPC and Gemini."""
        query_vec = await get_embedding(question)
        if not query_vec:
            return RagAnswerResponse(answer="Could not generate embedding for question.", grounded=False)

        # 1. Retrieve chunks via hybrid search or fallback vector match
        matched_chunks = []
        try:
            # Try hybrid search RPC (Reciprocal Rank Fusion of dense vectors + keyword FTS)
            rpc_res = client.rpc("match_chunks_hybrid", {
                "query_text": question,
                "query_embedding": query_vec,
                "match_count": top_k,
                "filter_document_id": document_id,
            }).execute()
            matched_chunks = rpc_res.data or []
        except Exception:
            try:
                rpc_res = client.rpc("match_chunks", {
                    "query_embedding": query_vec,
                    "match_count": top_k,
                    "min_similarity": min_similarity,
                    "filter_document_id": document_id,
                }).execute()
                matched_chunks = rpc_res.data or []
            except Exception as e:
                logger.warning("match_chunks fallback RPC error: %s", e)

        if not matched_chunks:
            return RagAnswerResponse(
                answer="I could not find sufficient information in the knowledge base documents to answer your question.",
                sources=[],
                grounded=False,
            )

        # 2. Build prompt with source boundaries
        context_parts = []
        sources = []
        for i, c in enumerate(matched_chunks):
            cid = c.get("id", str(i))
            doc_id = c.get("document_id", "doc")
            page = c.get("page", 1)
            similarity = c.get("similarity", 0.0)
            sources.append(RagSource(
                doc_id=doc_id,
                filename="Knowledge Source",
                page=page,
                chunk_id=cid,
                similarity=round(similarity, 3)
            ))
            context_parts.append(f"<source_evidence id='{cid}' page='{page}'>\n{c.get('text', '')}\n</source_evidence>")

        context_str = "\n\n".join(context_parts)
        prompt = (
            f"Question: {question}\n\n"
            f"Sources:\n{context_str}\n\n"
            f"Instructions:\n"
            f"Answer the question strictly using the provided source evidence. "
            f"Cite the source and page in square brackets [Doc, Page X]. "
            f"If the evidence does not contain the answer, reply that the information was not found."
        )

        genai_client = get_genai_client()
        if not genai_client:
            return RagAnswerResponse(
                answer="Relevant sources found, but Gemini API key is not configured for synthesis.",
                sources=sources,
                grounded=True,
            )

        try:
            res = genai_client.models.generate_content(
                model=settings.GEMINI_MODEL_FAST,
                contents=prompt,
            )
            return RagAnswerResponse(answer=res.text or "", sources=sources, grounded=True)
        except Exception as e:
            logger.error("RAG synthesis error: %s", e)
            return RagAnswerResponse(answer=f"Error generating answer: {e}", sources=sources, grounded=False)
