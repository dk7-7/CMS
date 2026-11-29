"""Knowledge and Media Tools for Google ADK agents."""

from typing import Any, Dict, List, Optional
from app.core.supabase import get_admin_client
from app.services.rag_service import DocumentService
from app.services.media_service import MediaService
from app.services.approval_service import ApprovalService
from app.schemas.cms import ApprovalCreate


async def retrieve_knowledge_chunks(
    query: str,
    document_id: Optional[str] = None,
    client=None,
) -> List[Dict[str, Any]]:
    """Retrieves relevant document chunks and source citations from the knowledge base."""
    client = client or get_admin_client()
    res = await DocumentService.ask_question(client, question=query, document_id=document_id)
    return [s.model_dump() for s in res.sources]


async def search_media_assets(query: str, client=None) -> List[Dict[str, Any]]:
    """Searches media items via natural language semantic search."""
    client = client or get_admin_client()
    return await MediaService.search_media(client, query=query)


async def propose_media_metadata(
    media_id: str,
    description: str,
    tags: List[str],
    category: Optional[str] = None,
    client=None,
    actor: str = "agent:media_intelligence",
) -> Dict[str, Any]:
    """Proposes AI-generated visual metadata for an image without overwriting confirmed tags."""
    client = client or get_admin_client()
    proposal = ApprovalCreate(
        proposed_payload={
            "media_id": media_id,
            "ai_description": description,
            "tags": tags,
            "category": category,
        },
        action="update",
    )
    res = await ApprovalService.create_proposal(client, proposal, actor=actor)
    return {
        "status": "pending_approval",
        "approval_id": res["id"],
        "message": f"Metadata proposal for media {media_id} submitted to Approval Queue."
    }
