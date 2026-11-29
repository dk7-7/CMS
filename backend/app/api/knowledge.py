from typing import Any, Dict, List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.rate_limit import check_ai_rate_limit
from app.core.security import get_current_user, require_roles
from app.schemas.cms import RagAnswerResponse, RagAskRequest
from app.services.rag_service import DocumentService
from app.services.media_service import MediaService

router = APIRouter(prefix="/knowledge", tags=["Knowledge Base & Grounded RAG"])


@router.post("/documents", response_model=Dict[str, Any])
async def upload_and_index_document(
    file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Uploads a PDF document, extracts text chunks, generates Gemini embeddings, and indexes in pgvector."""
    if not (file.filename and file.filename.lower().endswith(".pdf")):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are supported for document indexing")

    client = user["supabase"]
    file_bytes = await file.read()
    
    # 1. Store in media table
    media_item = await MediaService.upload_asset(client, owner_id=user["id"], file=file)
    
    # 2. Extract, embed & index
    return await DocumentService.index_document(
        client=client,
        owner_id=user["id"],
        media_id=media_item["id"],
        filename=file.filename,
        file_bytes=file_bytes,
    )


@router.get("/documents", response_model=List[Dict[str, Any]])
async def list_documents(
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """List indexed documents in the knowledge base."""
    client = user["supabase"]
    res = client.table("documents").select("*, media(filename, size_bytes)").order("created_at", desc=True).execute()
    return res.data or []


@router.post("/ask", response_model=RagAnswerResponse)
async def ask_rag_question(
    payload: RagAskRequest,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
    _rate_limit: None = Depends(check_ai_rate_limit),
):
    """Ask a question grounded in knowledge base documents with citations."""
    client = user["supabase"]
    return await DocumentService.ask_question(
        client=client,
        question=payload.question,
        document_id=payload.document_id,
        min_similarity=payload.min_similarity,
        top_k=payload.top_k,
    )
