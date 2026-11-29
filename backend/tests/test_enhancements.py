import math
import pytest
from app.ai.gemini import normalize_l2
from app.core.sanitizer import sanitize_html
from app.services.content_service import slugify
from app.services.revision_service import RevisionService


def test_vector_l2_normalization():
    """Ensure L2 normalized vectors have a unit magnitude of 1.0."""
    raw_vec = [3.0, 4.0, 0.0]  # magnitude = 5.0
    norm_vec = normalize_l2(raw_vec)
    magnitude = math.sqrt(sum(x * x for x in norm_vec))
    assert math.isclose(magnitude, 1.0, abs_tol=1e-5)
    assert math.isclose(norm_vec[0], 0.6, abs_tol=1e-5)
    assert math.isclose(norm_vec[1], 0.8, abs_tol=1e-5)


def test_html_sanitization_removes_xss():
    """Verify malicious XSS injection scripts are stripped while safe markup is preserved."""
    dirty = '<p>Safe text</p><script>alert("hacked")</script><img src="x" onerror="alert(1)"/>'
    clean = sanitize_html(dirty)
    assert "<script>" not in clean
    assert "alert" not in clean
    assert "<p>Safe text</p>" in clean
    assert 'src="x"' in clean


def test_slug_generation_and_cleaning():
    """Verify slug generation strips punctuation and handles whitespace."""
    title = "Hello World: The 2026 AI Architecture Review!"
    slug = slugify(title)
    assert slug == "hello-world-the-2026-ai-architecture-review"
    assert "!" not in slug
    assert ":" not in slug


def test_unified_diff_generation():
    """Verify revision diff generator produces unified diff lines."""
    v1 = "First version\nof an article.\n"
    v2 = "First version\nof a modified article.\nAdded line.\n"
    diff = RevisionService.get_diff(v1, v2, "Rev 1", "Rev 2")
    assert len(diff) > 0
    diff_text = "".join(diff)
    assert "+of a modified article." in diff_text
    assert "+Added line." in diff_text


def test_ai_rate_limiter():
    """Verify rate limiter blocks rapid calls beyond threshold."""
    from unittest.mock import MagicMock
    from fastapi import HTTPException
    from app.core.rate_limit import check_ai_rate_limit, _request_timestamps
    
    mock_request = MagicMock()
    mock_request.headers.get.return_value = "Bearer test-token-rate-limit"
    mock_request.client.host = "127.0.0.1"

    # Reset test client
    _request_timestamps["test-token-rate-limit"] = []

    # 3 allowed calls
    check_ai_rate_limit(mock_request, max_requests_per_minute=3)
    check_ai_rate_limit(mock_request, max_requests_per_minute=3)
    check_ai_rate_limit(mock_request, max_requests_per_minute=3)

    # 4th call should raise 429
    with pytest.raises(HTTPException) as exc_info:
        check_ai_rate_limit(mock_request, max_requests_per_minute=3)
    assert exc_info.value.status_code == 429


@pytest.mark.asyncio
async def test_rbac_unauthenticated_cannot_request_drafts():
    """Verify unauthenticated requests cannot query drafts (403 Forbidden)."""
    from unittest.mock import MagicMock
    from fastapi import HTTPException
    from app.services.content_service import ContentService

    mock_client = MagicMock()
    with pytest.raises(HTTPException) as exc:
        await ContentService.list_content(
            client=mock_client,
            user_id=None,
            user_role=None,
            status_filter="draft",
        )
    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_unified_user_can_query_drafts():
    """Verify any authenticated user can query drafts."""
    from unittest.mock import MagicMock
    from app.services.content_service import ContentService

    mock_client = MagicMock()
    mock_query = MagicMock()
    mock_client.table.return_value.select.return_value.order.return_value = mock_query
    mock_query.eq.return_value = mock_query
    mock_query.range.return_value.execute.return_value.data = [{"id": "1", "title": "User Draft"}]

    res = await ContentService.list_content(
        client=mock_client,
        user_id="user-456",
        user_role="user",
        status_filter="draft",
    )
    assert len(res) == 1
    mock_query.eq.assert_any_call("status", "draft")


@pytest.mark.asyncio
async def test_rbac_require_roles_enforcement():
    """Verify require_roles permits any authenticated user in unified user model."""
    from app.core.security import require_roles

    checker = require_roles("admin", "editor")

    # Any authenticated user passes regardless of role
    admin_user = {"id": "1", "role": "admin", "email": "admin@aether.dev"}
    assert await checker(admin_user) == admin_user

    editor_user = {"id": "2", "role": "editor", "email": "editor@aether.dev"}
    assert await checker(editor_user) == editor_user

    author_user = {"id": "3", "role": "author", "email": "author@aether.dev"}
    assert await checker(author_user) == author_user

    viewer_user = {"id": "4", "role": "viewer", "email": "viewer@aether.dev"}
    assert await checker(viewer_user) == viewer_user

    standard_user = {"id": "5", "role": "user", "email": "user@aether.dev"}
    assert await checker(standard_user) == standard_user


@pytest.mark.asyncio
async def test_public_article_hydration_fields():
    """Verify ContentService._hydrate_content_details computes reading time and author fallback."""
    from unittest.mock import MagicMock
    from app.services.content_service import ContentService

    mock_client = MagicMock()
    mock_item = {
        "id": "item-1",
        "title": "Public Test Article",
        "slug": "public-test-article",
        "body_md": "word " * 450,  # 450 words -> ~2 min read
        "status": "draft",
        "author_id": None,
    }

    hydrated = await ContentService._hydrate_content_details(mock_client, mock_item)
    assert hydrated["word_count"] == 450
    assert hydrated["reading_time_minutes"] == 2
    assert hydrated["author"]["full_name"] == "Editorial Contributor"
    assert hydrated["tags"] == []

