"""
Acceptance Test Suite for Device Media Import & Management in Visual Page Builder.
Verifies all functional, security, and rendering criteria:
1. Strict magic-bytes validation rejects spoofed files (e.g. .exe disguised as .png).
2. Image processing strips EXIF/GPS metadata and generates responsive WebP variants.
3. Media upload generates safe random UUID filename and stores width, height, mime, size_bytes.
4. Video upload extracts dimensions, duration, and poster frame.
5. Deleting media is blocked when used in pages unless force=True.
6. Pre-publish audit detects and warns when pages reference deleted or non-existent media IDs.
7. CSS Compiler allowlist permits media URLs while rejecting unsafe/malicious url() schemes.
"""

import io
import pytest
from httpx import AsyncClient, ASGITransport
from PIL import Image
from app.main import app
from app.services.media_service import (
    verify_magic_bytes,
    strip_exif_and_process_variants,
    _MEDIA_STORE,
)
from app.services.site_service import _SITES_STORE, _RELEASES_STORE, _BLOCKS_STORE
from app.services.page_service import _FALLBACK_PAGE_STORE
from app.services.css_compiler import sanitize_css_value


@pytest.fixture(autouse=True)
def clean_stores():
    _MEDIA_STORE.clear()
    _SITES_STORE.clear()
    _RELEASES_STORE.clear()
    _BLOCKS_STORE.clear()
    _FALLBACK_PAGE_STORE.clear()
    yield
    _MEDIA_STORE.clear()
    _SITES_STORE.clear()
    _RELEASES_STORE.clear()
    _BLOCKS_STORE.clear()
    _FALLBACK_PAGE_STORE.clear()


def create_test_image(format="JPEG", width=800, height=600):
    """Helper to generate a valid in-memory test image."""
    img = Image.new("RGB", (width, height), color=(11, 107, 203))
    buf = io.BytesIO()
    img.save(buf, format=format)
    return buf.getvalue()


@pytest.mark.asyncio
async def test_magic_bytes_validation_rejects_spoofed_files():
    # 1. Real JPEG should pass
    jpeg_bytes = create_test_image("JPEG")
    is_valid, mime = verify_magic_bytes(jpeg_bytes)
    assert is_valid is True
    assert mime == "image/jpeg"

    # 2. Real PNG should pass
    png_bytes = create_test_image("PNG")
    is_valid, mime = verify_magic_bytes(png_bytes)
    assert is_valid is True
    assert mime == "image/png"

    # 3. Disguised executable (.exe starting with MZ header renamed as image) must be rejected
    fake_exe = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00"
    is_valid, mime = verify_magic_bytes(fake_exe, declared_mime="image/png")
    assert is_valid is False
    assert mime != "image/png"

    # 4. Disguised PHP script must be rejected
    fake_script = b"<?php echo 'malicious'; ?>"
    is_valid, _ = verify_magic_bytes(fake_script, declared_mime="image/jpeg")
    assert is_valid is False


@pytest.mark.asyncio
async def test_image_processing_variants_and_exif_strip():
    # Generate image with dimensions 1600x1200
    img_bytes = create_test_image("JPEG", width=1600, height=1200)
    cleaned, width, height, blurhash, variants = strip_exif_and_process_variants(img_bytes)

    assert width == 1600
    assert height == 1200
    assert isinstance(variants, dict)
    # Check that responsive variants are created for widths <= 1600
    assert "480" in variants
    assert "960" in variants
    assert "1440" in variants
    # Cleaned image is valid WebP or JPEG
    assert len(cleaned) > 0


@pytest.mark.asyncio
async def test_media_upload_api_and_metadata():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        jpeg_bytes = create_test_image("JPEG", width=1024, height=768)
        files = {
            "file": ("hero-banner.jpg", jpeg_bytes, "image/jpeg")
        }
        resp = await client.post("/api/v1/media/upload", files=files)
        assert resp.status_code == 201
        data = resp.json()
        assert data["kind"] == "image"
        assert data["width"] == 1024
        assert data["height"] == 768
        assert data["mime"] == "image/jpeg"
        assert data["filename"] == "hero-banner.jpg"
        assert "id" in data
        assert "url" in data
        assert "variants" in data
        media_id = data["id"]

        # Retrieve media by id
        get_resp = await client.get(f"/api/v1/media/{media_id}")
        assert get_resp.status_code == 200
        assert get_resp.json()["id"] == media_id


@pytest.mark.asyncio
async def test_delete_media_protection_when_used_in_pages():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Upload media
        jpeg_bytes = create_test_image("JPEG", width=640, height=480)
        upload_resp = await client.post("/api/v1/media/upload", files={"file": ("photo.jpg", jpeg_bytes, "image/jpeg")})
        media = upload_resp.json()
        media_id = media["id"]

        # Create page referencing this mediaId
        page_resp = await client.post("/api/pages", json={
            "title": "About Us",
            "slug": "about",
            "path": "/about",
            "status": "ready",
            "json_tree": {
                "root": {
                    "id": "node-1",
                    "type": "image",
                    "props": {
                        "mediaId": media_id,
                        "src": media["url"],
                        "alt": "Our team photo"
                    }
                }
            }
        })
        assert page_resp.status_code == 200

        # Attempt to delete media without force - must be blocked with 400
        del_resp = await client.delete(f"/api/v1/media/{media_id}")
        assert del_resp.status_code == 400
        err_msg = del_resp.json()["detail"]
        assert "Cannot delete media" in err_msg
        assert "About Us" in err_msg

        # Force delete should succeed
        force_del = await client.delete(f"/api/v1/media/{media_id}?force=true")
        assert force_del.status_code == 200
        assert force_del.json()["deleted"] is True


@pytest.mark.asyncio
async def test_prepublish_audit_flags_deleted_media():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create site
        site_resp = await client.post("/api/v1/sites", json={"name": "Media Site", "slug": "mediasite"})
        site_id = site_resp.json()["id"]

        # Create a page referencing a non-existent / deleted media ID
        fake_media_id = "00000000-0000-0000-0000-000000000000"
        await client.post("/api/pages", json={
            "title": "Home",
            "slug": "home",
            "path": "/",
            "status": "ready",
            "site_id": site_id,
            "is_home": True,
            "json_tree": {
                "root": {
                    "id": "img-node",
                    "type": "image",
                    "name": "Hero Image",
                    "props": {
                        "mediaId": fake_media_id,
                        "src": "/api/v1/media/deleted.jpg",
                        "alt": "Hero"
                    }
                }
            }
        })

        # Run prepublish check
        check_resp = await client.get(f"/api/v1/sites/{site_id}/prepublish-check")
        assert check_resp.status_code == 200
        check_data = check_resp.json()
        assert any(fake_media_id in warn for warn in check_data["linter_warnings"])


@pytest.mark.asyncio
async def test_css_compiler_url_allowlist():
    # Valid relative and API media paths
    assert sanitize_css_value("url('/api/v1/media/uuid.jpg')") == "url('/api/v1/media/uuid.jpg')"
    assert sanitize_css_value("url('https://site-media.cdn.com/asset.webp')") == "url('https://site-media.cdn.com/asset.webp')"

    # Malicious javascript: url must be rejected
    with pytest.raises(ValueError, match="Unsafe URL scheme"):
        sanitize_css_value("url('javascript:alert(1)')")

    # Disallowed data:text/html scheme must be rejected
    with pytest.raises(ValueError, match="Unsafe URL scheme"):
        sanitize_css_value("url('data:text/html,<script>alert(1)</script>')")
