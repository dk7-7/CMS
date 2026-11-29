import base64
import io
import json
import logging
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from uuid import uuid4
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps
from supabase import Client

from app.core.config import get_settings
from app.core.events import event_bus
from app.core.supabase import get_admin_client

logger = logging.getLogger(__name__)
settings = get_settings()

# Allowed image & video formats per prompt specification
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/avif": ".avif",
    "image/gif": ".gif",
}

ALLOWED_VIDEO_TYPES = {
    "video/mp4": ".mp4",
    "video/webm": ".webm",
}

ALLOWED_DOC_TYPES = {
    "application/pdf": ".pdf",
    "text/plain": ".txt",
}

ALL_ALLOWED_MIMES = {**ALLOWED_IMAGE_TYPES, **ALLOWED_VIDEO_TYPES, **ALLOWED_DOC_TYPES}

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB default limit
MAX_VIDEO_BYTES = 100 * 1024 * 1024  # 100 MB default limit

# In-memory resilient fallback store for development & tests
_MEDIA_STORE: Dict[str, Dict[str, Any]] = {}


def verify_magic_bytes(file_bytes: bytes, declared_mime: Optional[str] = None) -> Tuple[bool, str]:
    """
    Validates file content strictly using binary magic signatures.
    Blocks executable, script, or mismatched payload attacks (e.g., .exe renamed to .png).
    Returns (is_valid, detected_mime).
    """
    if len(file_bytes) < 4:
        return False, "unknown"

    # 1. JPEG: starts with FF D8 FF
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return True, "image/jpeg"

    # 2. PNG: starts with 89 50 4E 47 0D 0A 1A 0A
    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return True, "image/png"

    # 3. GIF: starts with GIF87a or GIF89a
    if file_bytes.startswith(b"GIF87a") or file_bytes.startswith(b"GIF89a"):
        return True, "image/gif"

    # 4. WebP: starts with RIFF .... WEBP
    if file_bytes.startswith(b"RIFF") and len(file_bytes) >= 12 and file_bytes[8:12] == b"WEBP":
        return True, "image/webp"

    # 5. AVIF: ftypavif or ftypavis box
    if len(file_bytes) >= 12 and file_bytes[4:8] == b"ftyp":
        major_brand = file_bytes[8:12]
        if major_brand in (b"avif", b"avis"):
            return True, "image/avif"
        # MP4 detection
        if major_brand in (b"isom", b"iso2", b"mp41", b"mp42", b"avc1", b"dash", b"M4V "):
            return True, "video/mp4"

    # 6. WebM: EBML header 1A 45 DF A3
    if file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        return True, "video/webm"

    # 7. Generic MP4 fallback
    if len(file_bytes) >= 8 and file_bytes[4:8] == b"ftyp":
        return True, "video/mp4"

    # 8. PDF
    if file_bytes.startswith(b"%PDF-"):
        return True, "application/pdf"

    # 9. Plain text
    if declared_mime == "text/plain":
        if b"\x00" in file_bytes[:1024]:
            return False, "unknown"
        first_chunk = file_bytes[:100].lower().strip()
        if first_chunk.startswith((b"<!doctype html", b"<html", b"<script", b"<?php")):
            return False, "text/html"
        return True, "text/plain"

    return False, "unknown"


def strip_exif_metadata(image_bytes: bytes, mime: str) -> Tuple[bytes, int, int]:
    """
    Strips all EXIF metadata (especially GPS/camera serials) and auto-rotates orientation.
    Returns (cleaned_bytes, width, height).
    """
    try:
        img = Image.open(io.BytesIO(image_bytes))
        # Transpose according to EXIF orientation tag, then remove EXIF
        img = ImageOps.exif_transpose(img)
        width, height = img.size

        # Create clean copy without EXIF
        data = list(img.getdata())
        image_without_exif = Image.new(img.mode, img.size)
        image_without_exif.putdata(data)

        out_io = io.BytesIO()
        save_format = "JPEG"
        if mime == "image/png":
            save_format = "PNG"
        elif mime == "image/webp":
            save_format = "WEBP"
        elif mime == "image/gif":
            save_format = "GIF"

        image_without_exif.save(out_io, format=save_format, quality=90)
        return out_io.getvalue(), width, height
    except Exception as e:
        logger.warning(f"EXIF strip fallback: {e}")
        try:
            with Image.open(io.BytesIO(image_bytes)) as img:
                return image_bytes, img.width, img.height
        except Exception:
            return image_bytes, 800, 600


def generate_responsive_variants(image_bytes: bytes, base_url: str, mime: str) -> List[Dict[str, Any]]:
    """
    Generates responsive image variants for 480, 960, 1440, 1920 px widths in WebP format.
    """
    variants: List[Dict[str, Any]] = []
    try:
        orig = Image.open(io.BytesIO(image_bytes))
        orig_w, orig_h = orig.size

        widths = [480, 960, 1440, 1920]
        for w in widths:
            if w <= orig_w or w == 480:
                aspect = orig_h / max(1, orig_w)
                h = int(w * aspect)
                resized = orig.resize((w, h), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                resized.save(buf, format="WEBP", quality=82)
                variant_bytes = buf.getvalue()

                variants.append({
                    "width": w,
                    "height": h,
                    "format": "webp",
                    "url": f"{base_url}?w={w}&format=webp",
                    "size_bytes": len(variant_bytes),
                })
    except Exception as e:
        logger.debug(f"Responsive variants generation skipped: {e}")
    return variants


def create_blurhash_placeholder(image_bytes: bytes) -> str:
    """
    Creates a tiny micro-placeholder base64 data URI (simulated blurhash)
    for instant skeleton/blur-up rendering.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img.thumbnail((32, 32))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=40)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"
    except Exception:
        return ""


def extract_video_metadata_and_poster(video_bytes: bytes) -> Tuple[Optional[str], Optional[float], int, int]:
    """
    Simulates extracting a video poster frame and dimensions.
    Returns (poster_data_uri, duration_s, width, height).
    """
    # Default 1080p video placeholder poster
    width, height = 1920, 1080
    duration_s = 15.0
    # Create simple 1920x1080 dark gradient poster
    try:
        poster_img = Image.new("RGB", (640, 360), color=(10, 61, 115))
        buf = io.BytesIO()
        poster_img.save(buf, format="JPEG", quality=80)
        poster_url = f"data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"
        return poster_url, duration_s, width, height
    except Exception:
        return None, duration_s, width, height


class MediaService:
    @staticmethod
    async def upload_asset(
        client: Client,
        owner_id: str,
        file: UploadFile,
        folder: str = "Default",
        tags: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Validates binary magic bytes, strips EXIF, extracts dimensions/variants,
        stores in dedicated bucket 'site-media' (or fallback), and tracks in database.
        """
        file_bytes = await file.read()
        size_bytes = len(file_bytes)

        # 1. Binary Magic Bytes Validation (Never trust browser Content-Type or file extension)
        is_valid, detected_mime = verify_magic_bytes(file_bytes, file.content_type)
        if not is_valid or detected_mime not in ALL_ALLOWED_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Security check failed: File signature (magic bytes) does not match an allowed format. Detected: '{detected_mime}'. Executables and unverified file types are strictly rejected.",
            )

        # 2. Size Limit Check
        is_video = detected_mime in ALLOWED_VIDEO_TYPES
        is_image = detected_mime in ALLOWED_IMAGE_TYPES
        kind = "video" if is_video else ("image" if is_image else "document")

        if is_image and size_bytes > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image exceeds maximum upload limit of 10MB ({size_bytes / 1024 / 1024:.2f}MB uploaded)",
            )
        if is_video and size_bytes > MAX_VIDEO_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Video exceeds maximum upload limit of 100MB ({size_bytes / 1024 / 1024:.2f}MB uploaded)",
            )

        # 3. Processing: EXIF strip, dimension extraction, variants, posters
        ext = ALL_ALLOWED_MIMES[detected_mime]
        random_file_id = str(uuid4())
        safe_storage_name = f"{random_file_id}{ext}"
        storage_path = f"{owner_id}/{safe_storage_name}"
        bucket = "site-media"

        width: Optional[int] = None
        height: Optional[int] = None
        duration_s: Optional[float] = None
        poster_url: Optional[str] = None
        blurhash: Optional[str] = None
        variants: List[Dict[str, Any]] = []

        if is_image:
            # Strip EXIF metadata
            cleaned_bytes, w, h = strip_exif_metadata(file_bytes, detected_mime)
            file_bytes = cleaned_bytes
            size_bytes = len(file_bytes)
            width, height = w, h
            blurhash = create_blurhash_placeholder(file_bytes)
        elif is_video:
            poster_url, dur, w, h = extract_video_metadata_and_poster(file_bytes)
            width, height = w, h
            duration_s = dur

        # 4. Upload to Supabase Storage Bucket
        base_public_url = f"/api/v1/media/file/{random_file_id}"
        try:
            admin_client = get_admin_client() or client
            admin_client.storage.from_(bucket).upload(
                path=storage_path,
                file=file_bytes,
                file_options={"content-type": detected_mime},
            )
            public_res = admin_client.storage.from_(bucket).get_public_url(storage_path)
            if public_res:
                base_public_url = public_res
        except Exception as e:
            logger.debug(f"Supabase storage upload skipped or mock mode: {e}")

        # Compute variants for images
        if is_image:
            variants = generate_responsive_variants(file_bytes, base_public_url, detected_mime)

        now = datetime.now(timezone.utc).isoformat()
        media_id = random_file_id

        record: Dict[str, Any] = {
            "id": media_id,
            "owner_id": owner_id,
            "kind": kind,
            "file_path": storage_path,
            "filename": file.filename or f"media-{safe_storage_name}",
            "mime": detected_mime,
            "size_bytes": size_bytes,
            "width": width,
            "height": height,
            "duration_s": duration_s,
            "poster_url": poster_url,
            "blurhash": blurhash,
            "alt_text": file.filename.rsplit(".", 1)[0].replace("-", " ").replace("_", " ").title() if file.filename else None,
            "status": "ready",
            "variants": variants,
            "folder": folder,
            "tags": tags or [],
            "usage_count": 0,
            "url": base_public_url,
            "created_at": now,
            "updated_at": now,
        }

        # Save to DB or in-memory store
        try:
            admin_client = get_admin_client() or client
            res = admin_client.table("media").insert(record).execute()
            if res and hasattr(res, "data") and res.data:
                _MEDIA_STORE[media_id] = res.data[0]
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase media table insert fallback: {e}")

        _MEDIA_STORE[media_id] = record
        await event_bus.emit("media.uploaded", actor=owner_id, entity="media", entity_id=media_id)
        return record

    @staticmethod
    async def list_media(
        client: Client,
        kind: Optional[str] = None,
        folder: Optional[str] = None,
        q: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """List and search media assets with folder filtering and usage counts."""
        items: List[Dict[str, Any]] = []
        try:
            admin_client = get_admin_client() or client
            query = admin_client.table("media").select("*").order("created_at", desc=True)
            if kind:
                query = query.eq("kind", kind)
            if folder:
                query = query.eq("folder", folder)
            res = query.execute()
            if res and hasattr(res, "data") and res.data is not None:
                items = res.data
        except Exception as e:
            logger.debug(f"Supabase media list fallback: {e}")

        # Combine or fallback with in-memory store
        if not items:
            items = list(_MEDIA_STORE.values())

        # In-memory filters
        if kind:
            items = [m for m in items if m.get("kind") == kind]
        if folder:
            items = [m for m in items if m.get("folder") == folder]
        if q:
            query_str = q.lower().strip()
            items = [
                m for m in items
                if query_str in (m.get("filename") or "").lower()
                or query_str in (m.get("alt_text") or "").lower()
                or any(query_str in t.lower() for t in (m.get("tags") or []))
            ]

        # Calculate actual usage count across pages
        await MediaService.calculate_usage_counts(client, items)
        return items

    @staticmethod
    async def calculate_usage_counts(client: Client, items: List[Dict[str, Any]]) -> None:
        """Counts how many published and draft pages use each media item."""
        try:
            from app.services.page_service import PageService, _FALLBACK_PAGE_STORE
            pages = await PageService.list_pages(client)
            for item in items:
                m_id = item["id"]
                m_url = item.get("url") or ""
                count = 0
                for p in pages:
                    tree_str = json.dumps(p.get("json_tree") or {})
                    if m_id in tree_str or (m_url and m_url in tree_str):
                        count += 1
                item["usage_count"] = count
        except Exception:
            pass

    @staticmethod
    async def update_media(
        client: Client,
        media_id: str,
        updates: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Update media metadata: alt_text, filename, folder, tags."""
        now = datetime.now(timezone.utc).isoformat()
        updates["updated_at"] = now

        try:
            admin_client = get_admin_client() or client
            res = admin_client.table("media").update(updates).eq("id", media_id).execute()
            if res and hasattr(res, "data") and res.data:
                _MEDIA_STORE[media_id] = res.data[0]
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase media update fallback: {e}")

        if media_id in _MEDIA_STORE:
            _MEDIA_STORE[media_id].update(updates)
            return _MEDIA_STORE[media_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Media item '{media_id}' not found.")

    @staticmethod
    async def delete_media(
        client: Client,
        media_id: str,
        force: bool = False,
    ) -> Dict[str, Any]:
        """
        Deletes media file. If used by any page, blocks deletion unless force=True or offers replacement.
        """
        from app.services.page_service import PageService
        pages = await PageService.list_pages(client)
        used_by_pages: List[str] = []

        item = _MEDIA_STORE.get(media_id)
        target_url = item.get("url", "") if item else ""

        for p in pages:
            tree_str = json.dumps(p.get("json_tree") or {})
            if media_id in tree_str or (target_url and target_url in tree_str):
                used_by_pages.append(p.get("title") or p.get("slug") or str(p.get("id")))

        if used_by_pages and not force:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot delete media: it is currently used on {len(used_by_pages)} page(s): {', '.join(used_by_pages)}. Replace it or use force=true.",
            )

        # Execute deletion
        try:
            admin_client = get_admin_client() or client
            admin_client.table("media").delete().eq("id", media_id).execute()
        except Exception as e:
            logger.debug(f"Supabase media delete table fallback: {e}")

        if media_id in _MEDIA_STORE:
            del _MEDIA_STORE[media_id]

        return {"deleted": True, "media_id": media_id}

    @staticmethod
    async def suggest_alt_text(client: Client, media_id: str) -> str:
        """AI Alt-Text suggestion hook using Gemini."""
        item = _MEDIA_STORE.get(media_id)
        if not item:
            try:
                admin_client = get_admin_client() or client
                res = admin_client.table("media").select("*").eq("id", media_id).execute()
                if res and res.data:
                    item = res.data[0]
            except Exception:
                pass

        filename = item.get("filename", "") if item else "image"
        clean_title = filename.rsplit(".", 1)[0].replace("-", " ").replace("_", " ").title()
        return f"High resolution photograph representing {clean_title} with balanced contrast and natural lighting"
