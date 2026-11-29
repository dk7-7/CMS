from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status

from app.core.security import get_current_user, get_optional_user, require_roles
from app.core.supabase import get_admin_client
from app.schemas.cms import ContentCreate, ContentResponse, ContentUpdate
from app.services.content_service import ContentService

router = APIRouter(prefix="/content", tags=["Content (WordPress Posts/Pages)"])


@router.get("", response_model=List[Dict[str, Any]])
async def list_content(
    status_filter: Optional[str] = Query(None, alias="status"),
    category_id: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """List content articles and drafts with status and category filtering scoped by RBAC."""
    admin_client = get_admin_client()
    user_id = user["id"] if user else None
    user_role = user.get("role") if user else None
    return await ContentService.list_content(
        admin_client,
        user_id=user_id,
        user_role=user_role,
        status_filter=status_filter,
        category_id=category_id,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
async def create_content(
    payload: ContentCreate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Create a new article draft. Restricted to authors, editors, and admins."""
    admin_client = get_admin_client()
    return await ContentService.create_draft(admin_client, author_id=user["id"], data=payload)


@router.get("/slug/{slug}")
async def get_content_by_slug(
    slug: str,
    format: Optional[str] = Query(None, description="Set format=md to export raw markdown"),
    accept: Optional[str] = Header(None),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """Retrieve an article by public slug or UUID fallback. Supports ?format=md and Accept: text/markdown."""
    admin_client = get_admin_client()
    item = None
    try:
        item = await ContentService.get_content_by_slug(admin_client, slug)
    except Exception:
        pass

    if not item:
        try:
            item = await ContentService.get_content(admin_client, slug)
        except Exception:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")

    if item.get("status") != "published":
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Article not found or not published",
            )
        role = user.get("role", "user")
        if role not in ("admin", "editor", "user") and item.get("author_id") != user.get("id"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: You do not have permission to view unpublished content by other authors",
            )

    wants_markdown = format == "md" or (accept and "text/markdown" in accept)
    if wants_markdown:
        md_content = item.get("body_md") or item.get("body") or ""
        return Response(content=md_content, media_type="text/markdown")
    return item


@router.get("/{content_id}")
async def get_content(
    content_id: str,
    format: Optional[str] = Query(None, description="Set format=md to export raw markdown representation for LLMs/RAG"),
    accept: Optional[str] = Header(None),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """Retrieve an article by UUID or slug fallback. Supports ?format=md and Accept: text/markdown for clean LLM/RAG ingestion and public reading."""
    admin_client = get_admin_client()
    item = None
    try:
        item = await ContentService.get_content(admin_client, content_id)
    except Exception:
        pass

    if not item:
        try:
            item = await ContentService.get_content_by_slug(admin_client, content_id)
        except Exception:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")

    # Published content is publicly readable (including ?format=md); drafts/pending require auth
    if item.get("status") != "published":
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Article not found or not published"
            )
        role = user.get("role", "user")
        if role not in ("admin", "editor", "user") and item.get("author_id") != user.get("id"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: You do not have permission to view unpublished content by other authors"
            )

    wants_markdown = format == "md" or (accept and "text/markdown" in accept)
    if wants_markdown:
        md_content = item.get("body_md") or item.get("body") or ""
        return Response(content=md_content, media_type="text/markdown")
    return item


@router.put("/{content_id}", response_model=Dict[str, Any])
async def update_content(
    content_id: str,
    payload: ContentUpdate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Update a draft or rejected article. Authors can only update their own content."""
    admin_client = get_admin_client()
    return await ContentService.update_content(
        admin_client,
        content_id=content_id,
        user_id=user["id"],
        user_role=user.get("role", "author"),
        data=payload,
    )


@router.post("/{content_id}/request-review", response_model=Dict[str, Any])
async def submit_for_review(
    content_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Submit a draft article to the Human Approval Queue."""
    admin_client = get_admin_client()
    return await ContentService.submit_for_review(
        admin_client,
        content_id=content_id,
        user_id=user["id"],
        user_role=user.get("role", "author"),
    )


@router.post("/{content_id}/publish", response_model=Dict[str, Any])
async def publish_content(
    content_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author", "user")),
):
    """Publish an article. Content must be in 'approved' status."""
    client = user["supabase"]
    return await ContentService.publish_content(
        client,
        content_id=content_id,
        user_id=user["id"],
        user_role=user.get("role", "author"),
    )


# ==============================================================================
# Revisions & Rollback
# ==============================================================================

@router.get("/{content_id}/revisions", response_model=List[Dict[str, Any]])
async def list_content_revisions(
    content_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
):
    """List historical revision snapshots for an article."""
    from app.services.revision_service import RevisionService
    return await RevisionService.list_revisions(content_id)


@router.get("/{content_id}/revisions/{revision_number}")
async def get_content_revision(
    content_id: str,
    revision_number: int,
    user: Dict[str, Any] = Depends(get_current_user),
):
    """Get a specific historical revision."""
    from app.services.revision_service import RevisionService
    return await RevisionService.get_revision(content_id, revision_number)


@router.post("/{content_id}/rollback/{revision_number}")
async def rollback_content_revision(
    content_id: str,
    revision_number: int,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Rollback article to a previous revision. Creates a new rollback revision."""
    from app.services.revision_service import RevisionService
    return await RevisionService.rollback(content_id, revision_number, user_id=user["id"])


@router.get("/{content_id}/diff")
async def diff_content_revisions(
    content_id: str,
    from_rev: int = Query(..., description="Source revision number"),
    to_rev: int = Query(..., description="Target revision number"),
    user: Dict[str, Any] = Depends(get_current_user),
):
    """Generate line-by-line diff between two revisions."""
    from app.services.revision_service import RevisionService
    rev_a = await RevisionService.get_revision(content_id, from_rev)
    rev_b = await RevisionService.get_revision(content_id, to_rev)
    body_a = rev_a.get("body_md") or rev_a.get("body") or ""
    body_b = rev_b.get("body_md") or rev_b.get("body") or ""
    diff_lines = RevisionService.get_diff(body_a, body_b, f"Revision #{from_rev}", f"Revision #{to_rev}")
    return {
        "content_id": content_id,
        "from_rev": from_rev,
        "to_rev": to_rev,
        "diff_lines": diff_lines,
    }


@router.delete("/{content_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_content(
    content_id: str,
    user: Dict[str, Any] = Depends(require_roles("user")),
):
    """Delete an article / HTML document."""
    admin_client = get_admin_client()
    admin_client.table("content").delete().eq("id", content_id).execute()
    return None
