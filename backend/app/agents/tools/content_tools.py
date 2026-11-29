"""Controlled tools for Google ADK agents.

CRITICAL DESIGN RULE:
- Agents call tools.
- Tools call backend services.
- Mutations CREATE PROPOSALS in the approvals table.
- NO AGENT TOOL can publish or delete content directly.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from app.core.supabase import get_admin_client, get_user_client
from app.services.approval_service import ApprovalService
from app.services.content_service import ContentService
from app.schemas.cms import ApprovalCreate, ContentCreate


# ==========================================
# Read-Only Tools (Safe, Execute Immediately)
# ==========================================

async def search_content(query: str, client=None) -> List[Dict[str, Any]]:
    """Searches published or draft content by title or body."""
    client = client or get_admin_client()
    res = client.table("content").select("id, title, slug, summary, status").ilike("title", f"%{query}%").limit(10).execute()
    return res.data or []


async def get_content(content_id: str, client=None) -> Dict[str, Any]:
    """Retrieves content details, body, and summary by content ID."""
    client = client or get_admin_client()
    return await ContentService.get_content(client, content_id)


async def list_categories(client=None) -> List[Dict[str, Any]]:
    """Lists all available editorial categories and slugs."""
    client = client or get_admin_client()
    res = client.table("categories").select("*").execute()
    return res.data or []


# ==========================================
# Propose-Only Tools (Never Writes Directly)
# ==========================================

async def propose_new_content(
    title: str,
    body_md: str,
    summary: str,
    tags: List[str] = None,
    category_id: Optional[str] = None,
    client=None,
    actor: str = "agent:content_intelligence",
) -> Dict[str, Any]:
    """Proposes a brand-new article draft.
    
    Creates a pending row in the approvals table. 
    The article is NOT created or published until a human reviewer approves it.
    """
    client = client or get_admin_client()
    proposal = ApprovalCreate(
        proposed_payload={
            "title": title,
            "body": body_md,
            "body_md": body_md,
            "summary": summary,
            "tags": tags or [],
            "category_id": category_id,
            "ai_provenance": {
                "generated_by": actor,
                "model": "gemini-3.5-flash-lite",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        },
        action="create",
    )
    res = await ApprovalService.create_proposal(client, proposal, actor=actor)
    return {
        "status": "pending_approval",
        "approval_id": res["id"],
        "message": "Content draft submitted to the Human Approval Queue. It will not be published until reviewed."
    }


async def propose_content_update(
    content_id: str,
    proposed_body_md: str,
    summary: str,
    client=None,
    actor: str = "agent:content_intelligence",
) -> Dict[str, Any]:
    """Proposes an update or polish to an existing article.
    
    Creates an approval row. The live article is NOT altered until a human reviews and approves.
    """
    client = client or get_admin_client()
    proposal = ApprovalCreate(
        content_id=content_id,
        proposed_payload={
            "body": proposed_body_md,
            "body_md": proposed_body_md,
            "summary": summary,
        },
        action="update",
    )
    res = await ApprovalService.create_proposal(client, proposal, actor=actor)
    return {
        "status": "pending_approval",
        "approval_id": res["id"],
        "message": f"Update for content {content_id} submitted to Human Approval Queue."
    }


async def request_publish(
    content_id: str,
    client=None,
    actor: str = "agent:coordinator",
) -> Dict[str, Any]:
    """Submits an approved or drafted article for publishing.
    
    Does NOT publish. Creates a publishing approval request for an editor or admin.
    """
    client = client or get_admin_client()
    proposal = ApprovalCreate(
        content_id=content_id,
        proposed_payload={"publish_requested": True},
        action="publish",
    )
    res = await ApprovalService.create_proposal(client, proposal, actor=actor)
    return {
        "status": "pending_approval",
        "approval_id": res["id"],
        "message": f"Publish request for {content_id} submitted to the Human Approval Queue."
    }
