from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, Form, HTTPException, status
from supabase import Client

from app.core.security import get_current_user, require_roles
from app.core.supabase import get_admin_client
from app.services.media_service import MediaService
from app.schemas.media import MediaItemResponse, MediaUpdatePayload, AltTextSuggestionResponse

router = APIRouter(prefix="/media", tags=["Media Assets"])


@router.post("/upload", response_model=MediaItemResponse)
async def upload_media(
    file: UploadFile = File(...),
    folder: str = Form("Default"),
    tags: Optional[str] = Form(None),
    client: Client = Depends(get_admin_client),
):
    """
    Upload device media (images or videos) with binary magic bytes validation,
    EXIF metadata stripping, dimensions & responsive WebP variants extraction.
    """
    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []
    return await MediaService.upload_asset(
        client=client,
        owner_id="system",
        file=file,
        folder=folder,
        tags=tag_list,
    )


@router.get("", response_model=List[MediaItemResponse])
async def list_media(
    kind: Optional[str] = Query(None, pattern="^(image|video|document)$"),
    folder: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    client: Client = Depends(get_admin_client),
):
    """List and search uploaded media library assets with folder filtering and usage counters."""
    return await MediaService.list_media(client, kind=kind, folder=folder, q=q)


@router.put("/{media_id}", response_model=MediaItemResponse)
async def update_media(
    media_id: str,
    payload: MediaUpdatePayload,
    client: Client = Depends(get_admin_client),
):
    """Update media metadata including alt_text, filename, folder, or tags."""
    updates = payload.model_dump(exclude_unset=True)
    return await MediaService.update_media(client, media_id, updates)


@router.delete("/{media_id}")
async def delete_media(
    media_id: str,
    force: bool = Query(False, description="Force delete even if used by pages"),
    client: Client = Depends(get_admin_client),
):
    """Delete media asset. Blocks deletion if used across site pages unless force=true."""
    return await MediaService.delete_media(client, media_id, force=force)


@router.post("/{media_id}/suggest-alt", response_model=AltTextSuggestionResponse)
async def suggest_alt_text(
    media_id: str,
    client: Client = Depends(get_admin_client),
):
    """Suggest contextual accessibility alt text for an image."""
    alt = await MediaService.suggest_alt_text(client, media_id)
    return {"suggested_alt_text": alt}
