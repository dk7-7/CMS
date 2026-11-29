from typing import Any, Dict
from fastapi import APIRouter, Depends

from app.core.security import get_current_user, require_roles
from app.core.supabase import get_admin_client
from app.services.activity_service import ActivityService

router = APIRouter(tags=["Dashboard & Activity"])


@router.get("/dashboard/stats", response_model=Dict[str, Any])
async def get_dashboard_stats(
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Retrieve operational stats for the dashboard scoped by role. Restricted to editorial staff."""
    admin_client = get_admin_client()
    user_role = user.get("role", "author")
    user_id = user["id"]

    if user_role in ("admin", "editor"):
        drafts_count = len(admin_client.table("content").select("id").eq("status", "draft").execute().data or [])
        pending_count = len(admin_client.table("approvals").select("id").eq("status", "pending").execute().data or [])
    elif user_role == "author":
        drafts_count = len(admin_client.table("content").select("id").eq("status", "draft").eq("author_id", user_id).execute().data or [])
        pending_count = len(admin_client.table("content").select("id").eq("status", "pending_review").eq("author_id", user_id).execute().data or [])
    else:
        drafts_count = 0
        pending_count = 0

    published_count = len(admin_client.table("content").select("id").eq("status", "published").execute().data or [])
    media_count = len(admin_client.table("media").select("id").execute().data or [])
    docs_count = len(admin_client.table("documents").select("id").execute().data or [])

    recent_activity = await ActivityService.list_recent_activity(admin_client, limit=10)

    return {
        "drafts": drafts_count,
        "pending_reviews": pending_count,
        "published": published_count,
        "media_assets": media_count,
        "indexed_documents": docs_count,
        "recent_activity": recent_activity,
    }


@router.get("/activity")
async def get_activity_log(
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Event bus audit trail log."""
    client = user["supabase"]
    return await ActivityService.list_recent_activity(client, limit=50)
