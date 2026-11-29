"""CMS Collections API Endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, status, Query
from app.core.security import get_optional_user, require_roles
from app.schemas.collections import (
    CollectionCreate,
    CollectionResponse,
    CollectionItemCreate,
    CollectionItemUpdate,
    CollectionItemResponse,
)
from app.services.collection_service import CollectionService

router = APIRouter(prefix="/collections", tags=["Collections"])


@router.get("", response_model=List[CollectionResponse])
async def list_collections(
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """List all available collections with item counts."""
    return CollectionService.list_collections()


@router.post("", response_model=CollectionResponse, status_code=status.HTTP_201_CREATED)
async def create_collection(
    payload: CollectionCreate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Create a new collection schema. Restricted to admins and editors."""
    return CollectionService.create_collection(payload)


@router.get("/{slug}", response_model=CollectionResponse)
async def get_collection(
    slug: str,
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """Get a collection by ID or slug."""
    return CollectionService.get_collection(slug)


@router.delete("/{col_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection(
    col_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Delete a collection. Restricted to admins and editors."""
    CollectionService.delete_collection(col_id)


# --- Collection Items (Public / Reader or Admin) ---
@router.get("/{slug}/items", response_model=List[CollectionItemResponse])
async def list_collection_items(
    slug: str,
    status_filter: Optional[str] = Query(None, alias="status"),
):
    """List records in a collection (accessible to public site for rendering)."""
    return CollectionService.list_items(slug, status_filter=status_filter)


@router.post("/{slug}/items", response_model=CollectionItemResponse, status_code=status.HTTP_201_CREATED)
async def create_collection_item(
    slug: str,
    payload: CollectionItemCreate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Add a record into a collection. Restricted to authenticated editorial users."""
    return CollectionService.create_item(slug, payload)


@router.put("/{slug}/items/{item_id}", response_model=CollectionItemResponse)
async def update_collection_item(
    slug: str,
    item_id: str,
    payload: CollectionItemUpdate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Update a collection record. Restricted to authenticated editorial users."""
    return CollectionService.update_item(slug, item_id, payload)


@router.delete("/{slug}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection_item(
    slug: str,
    item_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Delete a record. Restricted to admins and editors."""
    CollectionService.delete_item(slug, item_id)
