import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4
from fastapi import HTTPException, status
from supabase import Client

from app.core.events import event_bus
from app.core.sanitizer import sanitize_html
from app.schemas.cms import ContentCreate, ContentUpdate


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    text = re.sub(r"^-+|-+$", "", text)
    return text or str(uuid4())[:8]


def detect_content_type(row: Dict[str, Any]) -> str:
    if row.get("content_type") in ("html", "markdown"):
        return row["content_type"]
    body = row.get("body_md") or row.get("body") or ""
    b = body.strip().lower()
    if (
        b.startswith("<!-- aether:content_type=html -->")
        or b.startswith("<!doctype html")
        or b.startswith("<html")
        or ("<html" in b and "</html>" in b)
    ):
        return "html"
    return "markdown"


class ContentService:
    @staticmethod
    async def list_content(
        client: Client,
        user_id: Optional[str] = None,
        user_role: Optional[str] = None,
        status_filter: Optional[str] = None,
        category_id: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        select_fields = "*, categories(id, name, slug), profiles:author_id(id, full_name, email)"
        # Any logged-in / authenticated user has full access across all statuses
        if user_role in ("admin", "editor", "user", "authenticated") or user_role:
            query = client.table("content").select(select_fields).order("created_at", desc=True)
            if status_filter:
                query = query.eq("status", status_filter)
            if category_id:
                query = query.eq("category_id", category_id)
            res = query.range(offset, offset + limit - 1).execute()
            data = res.data or []
        else:
            # Unauthenticated: Strictly restricted to published content
            if status_filter and status_filter != "published":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Forbidden: Viewers can only access published content",
                )
            query = client.table("content").select(select_fields).eq("status", "published").order("created_at", desc=True)
            if category_id:
                query = query.eq("category_id", category_id)
            res = query.range(offset, offset + limit - 1).execute()
            data = res.data or []

        # Annotate author, category, reading_time, content_type
        for row in data:
            row["author"] = row.get("profiles") or {"full_name": "Editorial Contributor"}
            row["category"] = row.get("categories")
            row["content_type"] = detect_content_type(row)
            body_text = row.get("body_md") or row.get("body") or ""
            row["reading_time_minutes"] = max(1, round(len(body_text.split()) / 200))
        return data

    @staticmethod
    async def _hydrate_content_details(client: Client, item: Dict[str, Any]) -> Dict[str, Any]:
        """Hydrates full reader-facing details: author, category, tags, reading time, related & prev/next."""
        # 1. Author profile
        if item.get("profiles"):
            item["author"] = item.get("profiles")
        elif item.get("author_id"):
            try:
                prof_res = client.table("profiles").select("id, full_name, email").eq("id", item["author_id"]).execute()
                item["author"] = prof_res.data[0] if prof_res.data else {"full_name": "Editorial Contributor"}
            except Exception:
                item["author"] = {"full_name": "Editorial Contributor"}
        else:
            item["author"] = {"full_name": "Editorial Contributor"}

        # 2. Category
        item["category"] = item.get("categories")
        item["content_type"] = detect_content_type(item)

        # 3. Tags
        try:
            tags_res = client.table("content_tags").select("tags(id, name, slug)").eq("content_id", item["id"]).execute()
            item["tags"] = [t["tags"] for t in tags_res.data if t.get("tags")] if tags_res.data else []
        except Exception:
            item["tags"] = []

        # 4. Featured Image
        if item.get("featured_image_id"):
            try:
                img_res = client.table("media").select("id, filename, file_path, ai_description").eq("id", item["featured_image_id"]).execute()
                item["featured_image"] = img_res.data[0] if img_res.data else None
            except Exception:
                item["featured_image"] = None
        else:
            item["featured_image"] = None

        # 5. Reading Time & Word Count
        body_text = item.get("body_md") or item.get("body") or ""
        words = len(body_text.split())
        item["word_count"] = words
        item["reading_time_minutes"] = max(1, round(words / 200))

        # 6. Related Articles & Prev/Next (only computed for published articles)
        if item.get("status") == "published":
            try:
                rel_q = client.table("content").select(
                    "id, title, slug, summary, published_at, category_id, categories(name, slug)"
                ).eq("status", "published").neq("id", item["id"])
                if item.get("category_id"):
                    rel_q = rel_q.eq("category_id", item["category_id"])
                rel_res = rel_q.order("published_at", desc=True).limit(3).execute()
                
                # If no related in same category, fallback to latest published
                if not rel_res.data:
                    rel_res = client.table("content").select(
                        "id, title, slug, summary, published_at, category_id, categories(name, slug)"
                    ).eq("status", "published").neq("id", item["id"]).order("published_at", desc=True).limit(3).execute()
                item["related_articles"] = rel_res.data or []
            except Exception:
                item["related_articles"] = []

            pub_at = item.get("published_at")
            if pub_at:
                try:
                    prev_res = client.table("content").select("id, title, slug").eq("status", "published").lt("published_at", pub_at).order("published_at", desc=True).limit(1).execute()
                    item["prev_article"] = prev_res.data[0] if prev_res.data else None
                    next_res = client.table("content").select("id, title, slug").eq("status", "published").gt("published_at", pub_at).order("published_at", desc=False).limit(1).execute()
                    item["next_article"] = next_res.data[0] if next_res.data else None
                except Exception:
                    item["prev_article"] = None
                    item["next_article"] = None
            else:
                item["prev_article"] = None
                item["next_article"] = None
        else:
            item["related_articles"] = []
            item["prev_article"] = None
            item["next_article"] = None

        return item

    @staticmethod
    async def get_content(client: Client, content_id: str) -> Dict[str, Any]:
        res = client.table("content").select("*, categories(name, slug), profiles:author_id(id, full_name, email)").eq("id", content_id).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content not found")
        return await ContentService._hydrate_content_details(client, res.data[0])

    @staticmethod
    async def get_content_by_slug(client: Client, slug: str) -> Dict[str, Any]:
        res = client.table("content").select("*, categories(name, slug), profiles:author_id(id, full_name, email)").eq("slug", slug).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content not found")
        return await ContentService._hydrate_content_details(client, res.data[0])

    @staticmethod
    async def create_draft(
        client: Client,
        author_id: str,
        data: ContentCreate,
        created_by_agent: bool = False,
    ) -> Dict[str, Any]:
        slug = data.slug or slugify(data.title)
        
        # Check slug uniqueness
        existing = client.table("content").select("id").eq("slug", slug).execute()
        if existing.data:
            slug = f"{slug}-{str(uuid4())[:6]}"

        status_val = getattr(data, "status", None) or ("ai_proposed" if created_by_agent else "published")
        now_iso = datetime.now(timezone.utc).isoformat()
        pub_at = now_iso if status_val == "published" else None

        is_html = (getattr(data, "content_type", None) == "html") or (
            bool(data.body_md and (
                data.body_md.strip().lower().startswith("<!doctype html")
                or data.body_md.strip().lower().startswith("<html")
            ))
        )
        body_content = data.body_md or data.body
        if is_html and not (
            body_content.strip().lower().startswith("<!doctype html")
            or body_content.strip().lower().startswith("<html")
        ):
            body_content = f"<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"utf-8\">\n  <title>{data.title}</title>\n</head>\n<body>\n{body_content}\n</body>\n</html>"

        payload = {
            "title": data.title.strip(),
            "slug": slug,
            "body": sanitize_html(data.body) if not is_html else body_content,
            "body_md": body_content,
            "summary": data.summary,
            "status": status_val,
            "category_id": data.category_id,
            "author_id": author_id,
            "created_by_agent": created_by_agent,
            "featured_image_id": data.featured_image_id,
            "published_at": pub_at,
            "created_at": now_iso,
            "updated_at": now_iso,
        }

        res = client.table("content").insert(payload).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create content")

        created = res.data[0]
        actor = "agent" if created_by_agent else author_id
        await event_bus.emit("content.created", actor=actor, entity="content", entity_id=created["id"], metadata={"title": data.title})
        return created

    @staticmethod
    async def update_content(
        client: Client,
        content_id: str,
        user_id: str,
        user_role: str,
        data: ContentUpdate,
    ) -> Dict[str, Any]:
        current = await ContentService.get_content(client, content_id)

        if current.get("status") == "published":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Published content cannot be directly updated. Create an approval update request instead."
            )

        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        if "body" in update_dict:
            update_dict["body"] = sanitize_html(update_dict["body"])
        if "title" in update_dict and "slug" not in update_dict:
            update_dict["slug"] = slugify(update_dict["title"])
        update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()

        res = client.table("content").update(update_dict).eq("id", content_id).execute()
        if not res.data:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Update failed")

        updated = res.data[0]
        await event_bus.emit("content.updated", actor=user_id, entity="content", entity_id=content_id)
        return updated

    @staticmethod
    async def submit_for_review(
        client: Client,
        content_id: str,
        user_id: str,
        user_role: str = "author",
    ) -> Dict[str, Any]:
        current = await ContentService.get_content(client, content_id)
        if user_role == "viewer":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: Viewers do not have permission to submit content for review",
            )
        if user_role not in ("admin", "editor") and current.get("author_id") != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: Authors can only submit their own content for review",
            )

        if current.get("status") not in ("draft", "ai_proposed", "rejected"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Cannot submit content with status '{current.get('status')}'")

        # Update status to pending_review
        res = client.table("content").update({
            "status": "pending_review",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }).eq("id", content_id).execute()

        # Create or update approval row
        approval_payload = {
            "content_id": content_id,
            "proposed_payload": {
                "title": current["title"],
                "body": current["body"],
                "body_md": current.get("body_md"),
                "summary": current.get("summary"),
            },
            "action": "publish",
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        client.table("approvals").insert(approval_payload).execute()

        await event_bus.emit("content.submitted_review", actor=user_id, entity="content", entity_id=content_id)
        return res.data[0]

    @staticmethod
    async def publish_content(client: Client, content_id: str, user_id: str, user_role: str = "user") -> Dict[str, Any]:
        """Publishing endpoint. Any authenticated user can publish directly."""
        from app.core.supabase import get_admin_client
        admin_client = get_admin_client()
        current = await ContentService.get_content(admin_client, content_id)

        now = datetime.now(timezone.utc).isoformat()
        res = admin_client.table("content").update({
            "status": "published",
            "published_at": now,
            "updated_at": now,
        }).eq("id", content_id).execute()

        await event_bus.emit("content.published", actor=user_id, entity="content", entity_id=content_id)
        return res.data[0] if res.data else {"id": content_id, "status": "published", "published_at": now}
