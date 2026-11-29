from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4
from fastapi import HTTPException, status
from supabase import Client

from app.core.events import event_bus
from app.core.supabase import get_admin_client
from app.schemas.cms import ApprovalCreate, ApprovalUpdate


class ApprovalService:
    @staticmethod
    async def list_pending_approvals(client: Client) -> List[Dict[str, Any]]:
        admin_client = get_admin_client()
        res = admin_client.table("approvals").select("*, content(title, slug, status)").eq("status", "pending").order("created_at", desc=True).execute()
        return res.data or []

    @staticmethod
    async def get_approval(client: Client, approval_id: str) -> Dict[str, Any]:
        admin_client = get_admin_client()
        res = admin_client.table("approvals").select("*, content(*)").eq("id", approval_id).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found")
        return res.data[0]

    @staticmethod
    async def create_proposal(
        client: Client,
        data: ApprovalCreate,
        actor: str = "agent",
    ) -> Dict[str, Any]:
        admin_client = get_admin_client()
        payload = {
            "content_id": data.content_id,
            "agent_run_id": data.agent_run_id,
            "proposed_payload": data.proposed_payload,
            "action": data.action,
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        res = admin_client.table("approvals").insert(payload).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create approval request")

        created = res.data[0]
        await event_bus.emit("approval.created", actor=actor, entity="approval", entity_id=created["id"])
        return created

    @staticmethod
    async def update_proposal(
        client: Client,
        approval_id: str,
        data: ApprovalUpdate,
        user_id: str,
    ) -> Dict[str, Any]:
        """Allows humans to edit proposed changes before approving."""
        admin_client = get_admin_client()
        approval = await ApprovalService.get_approval(client, approval_id)
        if approval["status"] != "pending":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Can only edit pending proposals")

        res = admin_client.table("approvals").update({
            "proposed_payload": data.proposed_payload
        }).eq("id", approval_id).execute()
        return res.data[0] if res.data else {"id": approval_id, "proposed_payload": data.proposed_payload}

    @staticmethod
    async def approve_proposal(
        client: Client,
        approval_id: str,
        reviewer_id: str,
        reviewer_role: str = "editor",
        comment: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Human approval action. Applies the proposal to the content record."""
        admin_client = get_admin_client()
        approval = await ApprovalService.get_approval(client, approval_id)
        if approval["status"] != "pending":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Proposal already resolved")

        now = datetime.now(timezone.utc).isoformat()
        proposed = approval["proposed_payload"]
        content_id = approval.get("content_id")
        action = approval["action"]

        # 1. Apply changes based on action
        if action == "create":
            # Insert new content as approved
            from app.services.content_service import slugify
            title = proposed.get("title", "Untitled Draft")
            slug = slugify(title)
            # Ensure unique slug
            existing = admin_client.table("content").select("id").eq("slug", slug).execute()
            if existing.data:
                slug = f"{slug}-{str(uuid4())[:6]}"

            new_content = admin_client.table("content").insert({
                "title": title,
                "slug": slug,
                "body": proposed.get("body", proposed.get("body_md", "")),
                "body_md": proposed.get("body_md", proposed.get("body", "")),
                "summary": proposed.get("summary"),
                "status": "approved",
                "category_id": proposed.get("category_id"),
                "author_id": reviewer_id,
                "created_by_agent": True,
                "created_at": now,
                "updated_at": now,
            }).execute()
            if new_content.data:
                content_id = new_content.data[0]["id"]
        elif action in ("update", "publish"):
            if content_id:
                update_fields = {
                    "status": "approved",
                    "updated_at": now,
                }
                if "title" in proposed:
                    update_fields["title"] = proposed["title"]
                if "body" in proposed:
                    update_fields["body"] = proposed["body"]
                if "body_md" in proposed:
                    update_fields["body_md"] = proposed["body_md"]
                if "summary" in proposed:
                    update_fields["summary"] = proposed["summary"]
                admin_client.table("content").update(update_fields).eq("id", content_id).execute()

        # 2. Create revision snapshot
        if content_id:
            try:
                from app.services.revision_service import RevisionService
                await RevisionService.create_snapshot(
                    content_id=content_id,
                    title=proposed.get("title", "Untitled Draft"),
                    body=proposed.get("body", proposed.get("body_md", "")),
                    body_md=proposed.get("body_md", proposed.get("body", "")),
                    summary=proposed.get("summary"),
                    author_id=reviewer_id,
                    change_reason=f"Approved proposal {approval_id}",
                )
            except Exception as e:
                logger.warning("Could not snapshot revision on approval: %s", e)

        # 3. Mark approval as approved
        res = admin_client.table("approvals").update({
            "status": "approved",
            "content_id": content_id,
            "reviewer_id": reviewer_id,
            "reviewer_comment": comment,
            "reviewed_at": now,
        }).eq("id", approval_id).execute()

        await event_bus.emit("approval.granted", actor=reviewer_id, entity="approval", entity_id=approval_id)
        return res.data[0] if res.data else {
            "id": approval_id,
            "status": "approved",
            "content_id": content_id,
            "reviewer_id": reviewer_id,
            "reviewed_at": now
        }

    @staticmethod
    async def reject_proposal(
        client: Client,
        approval_id: str,
        reviewer_id: str,
        comment: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Human rejection action."""
        admin_client = get_admin_client()
        approval = await ApprovalService.get_approval(client, approval_id)
        if approval["status"] != "pending":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Proposal already resolved")

        now = datetime.now(timezone.utc).isoformat()
        if approval.get("content_id"):
            admin_client.table("content").update({
                "status": "rejected",
                "updated_at": now,
            }).eq("id", approval["content_id"]).execute()

        res = admin_client.table("approvals").update({
            "status": "rejected",
            "reviewer_id": reviewer_id,
            "reviewer_comment": comment,
            "reviewed_at": now,
        }).eq("id", approval_id).execute()

        await event_bus.emit("approval.rejected", actor=reviewer_id, entity="approval", entity_id=approval_id)
        return res.data[0] if res.data else {
            "id": approval_id,
            "status": "rejected",
            "reviewer_id": reviewer_id,
            "reviewed_at": now
        }
