"""Page Builder API endpoints.
Provides CRUD, draft/publish lifecycle, revision history, Four-Eyes governance, and public retrieval.
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from app.core.security import get_optional_user, require_roles
from app.core.supabase import get_admin_client
from app.schemas.pages import BreakGlassRequest, PageCreate, PageUpdate
from app.services.page_service import PageService

router = APIRouter(prefix="/pages", tags=["Page Builder"])


@router.get("", response_model=List[Dict[str, Any]])
async def list_pages(
    response: Response,
    status_filter: Optional[str] = Query(None, alias="status"),
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """List all created pages. Scoped to published if unauthenticated."""
    client = user["supabase"] if user and "supabase" in user else get_admin_client()
    effective_status = status_filter if user else "published"
    pages = await PageService.list_pages(client, status_filter=effective_status)
    if pages:
        origin = pages[0].get("data_origin", "pages")
        response.headers["X-CMS-Data-Origin"] = origin
    return pages


@router.post("", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
async def create_page(
    payload: PageCreate,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Create a new page from a visual builder JSON tree. Accessible to all authenticated users."""
    result = await PageService.create_page(payload, user_id=user["id"])
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result


@router.get("/slug/{slug}", response_model=Dict[str, Any])
async def get_page_by_slug(
    slug: str,
    response: Response,
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """Public retrieval of a page by its URL slug."""
    require_pub = True if not user else False
    result = await PageService.get_page_by_slug(slug, require_published=require_pub)
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    if result.get("css_hash"):
        response.headers["ETag"] = f'W/"{result["css_hash"]}"'
    return result


@router.get("/{page_id}", response_model=Dict[str, Any])
async def get_page(
    page_id: str,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Get full JSON tree of a page for editing. Requires authentication."""
    result = await PageService.get_page_by_id(page_id)
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result


@router.put("/{page_id}", response_model=Dict[str, Any])
async def update_page(
    page_id: str,
    payload: PageUpdate,
    response: Response,
    create_revision: bool = Query(False),
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Update page content, props, or styles. Requires authentication."""
    result = await PageService.update_page(
        page_id,
        payload,
        create_revision=create_revision,
        user_id=user["id"],
        user_role=user.get("role", "user"),
    )
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result


@router.post("/{page_id}/request-review", response_model=Dict[str, Any])
async def request_page_review(
    page_id: str,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Submit a visual page for editorial review."""
    result = await PageService.request_review(page_id, user_id=user["id"])
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result


@router.post("/{page_id}/approve", response_model=Dict[str, Any])
async def approve_page(
    page_id: str,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Approve a visual page for publication."""
    result = await PageService.approve_page(
        page_id,
        reviewer_id=user["id"],
        reviewer_role=user.get("role", "user"),
    )
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result


@router.post("/{page_id}/publish", response_model=Dict[str, Any])
async def publish_page(
    page_id: str,
    response: Response,
    payload: Optional[BreakGlassRequest] = None,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Publish a page live. Accessible directly to any authenticated user."""
    break_glass = payload.break_glass if payload else False
    break_glass_reason = payload.reason if payload else None

    result = await PageService.publish_page(
        page_id,
        user_id=user["id"],
        user_role=user.get("role", "user"),
        break_glass=break_glass,
        break_glass_reason=break_glass_reason,
    )
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    if result.get("css_hash"):
        response.headers["ETag"] = f'W/"{result["css_hash"]}"'
    return result


@router.delete("/{page_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_page(
    page_id: str,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Delete a page and its revision history."""
    await PageService.delete_page(page_id, user_id=user["id"], user_role=user.get("role", "user"))


@router.get("/{page_id}/revisions", response_model=List[Dict[str, Any]])
async def list_page_revisions(
    page_id: str,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """List historical revision snapshots for a page."""
    return await PageService.list_revisions(page_id)


@router.post("/{page_id}/rollback/{revision_id}", response_model=Dict[str, Any])
async def rollback_page_revision(
    page_id: str,
    revision_id: str,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles()),
):
    """Rollback a page to a specific historical snapshot."""
    result = await PageService.rollback_to_revision(page_id, revision_id, user_id=user["id"])
    response.headers["X-CMS-Data-Origin"] = result.get("data_origin", "pages")
    return result
