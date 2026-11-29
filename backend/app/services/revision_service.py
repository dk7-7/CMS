import difflib
from datetime import datetime, timezone
import logging
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status
from supabase import Client

from app.core.events import event_bus
from app.core.supabase import get_admin_client

logger = logging.getLogger(__name__)


class RevisionService:
    @staticmethod
    async def create_snapshot(
        content_id: str,
        title: str,
        body: str,
        body_md: Optional[str],
        summary: Optional[str],
        author_id: Optional[str],
        change_reason: str = "Automated snapshot",
    ) -> Optional[Dict[str, Any]]:
        """Creates an immutable revision snapshot of the article."""
        admin_client = get_admin_client()
        try:
            # Get current max revision number
            res = (
                admin_client.table("content_revisions")
                .select("revision_number")
                .eq("content_id", content_id)
                .order("revision_number", desc=True)
                .limit(1)
                .execute()
            )
            next_rev = (res.data[0]["revision_number"] + 1) if res.data else 1

            now = datetime.now(timezone.utc).isoformat()
            payload = {
                "content_id": content_id,
                "revision_number": next_rev,
                "title": title,
                "body": body,
                "body_md": body_md or body,
                "summary": summary,
                "author_id": author_id,
                "change_reason": change_reason,
                "created_at": now,
            }
            insert_res = admin_client.table("content_revisions").insert(payload).execute()
            return insert_res.data[0] if insert_res.data else None
        except Exception as e:
            logger.warning("Could not persist revision snapshot: %s", e)
            return None

    @staticmethod
    async def list_revisions(content_id: str) -> List[Dict[str, Any]]:
        """List all revisions for an article in descending order."""
        admin_client = get_admin_client()
        try:
            res = (
                admin_client.table("content_revisions")
                .select("*")
                .eq("content_id", content_id)
                .order("revision_number", desc=True)
                .execute()
            )
            return res.data or []
        except Exception as e:
            logger.warning("Error fetching revisions: %s", e)
            return []

    @staticmethod
    async def get_revision(content_id: str, revision_number: int) -> Dict[str, Any]:
        """Fetch a specific historical revision."""
        admin_client = get_admin_client()
        res = (
            admin_client.table("content_revisions")
            .select("*")
            .eq("content_id", content_id)
            .eq("revision_number", revision_number)
            .execute()
        )
        if not res.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Revision #{revision_number} not found for this article",
            )
        return res.data[0]

    @staticmethod
    async def rollback(content_id: str, revision_number: int, user_id: str) -> Dict[str, Any]:
        """Rollback article to a previous revision."""
        admin_client = get_admin_client()
        target_rev = await RevisionService.get_revision(content_id, revision_number)

        now = datetime.now(timezone.utc).isoformat()
        update_data = {
            "title": target_rev["title"],
            "body": target_rev["body"],
            "body_md": target_rev["body_md"],
            "summary": target_rev.get("summary"),
            "updated_at": now,
        }
        res = admin_client.table("content").update(update_data).eq("id", content_id).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Rollback update failed")

        # Create a new revision documenting the rollback
        await RevisionService.create_snapshot(
            content_id=content_id,
            title=target_rev["title"],
            body=target_rev["body"],
            body_md=target_rev["body_md"],
            summary=target_rev.get("summary"),
            author_id=user_id,
            change_reason=f"Rollback to revision #{revision_number}",
        )

        await event_bus.emit("content.updated", actor=user_id, entity="content", entity_id=content_id, metadata={"action": "content.rollback", "target_revision": revision_number})
        return res.data[0]

    @staticmethod
    def get_diff(content_a: str, content_b: str, from_label: str = "A", to_label: str = "B") -> List[str]:
        """Generates unified diff between two text versions."""
        lines_a = content_a.splitlines(keepends=True)
        lines_b = content_b.splitlines(keepends=True)
        diff = difflib.unified_diff(lines_a, lines_b, fromfile=from_label, tofile=to_label)
        return list(diff)
