"""Integration tests for Page Builder endpoints."""

import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.core.security import create_access_token


@pytest.fixture
def auth_headers():
    token = create_access_token({"sub": "a7edbb2d-3ae0-4c99-986e-6900f049e7b2", "email": "admin@aethercms.dev", "role": "admin"})
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_page_builder_lifecycle_api(auth_headers):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Create a Page
        page_payload = {
            "title": "Agency Landing",
            "slug": "agency-landing",
            "status": "draft",
            "json_tree": {
                "version": "1.0.0",
                "root": {
                    "id": "root-section",
                    "type": "section",
                    "name": "Hero Section",
                    "category": "layout",
                    "props": {},
                    "children": [
                        {
                            "id": "heading-1",
                            "type": "heading",
                            "name": "Hero Title",
                            "category": "basics",
                            "props": {"text": "Scale Your Editorial Velocity", "level": 1},
                            "styles": {"desktop": {"fontSize": "3rem", "color": "#0a3d73"}},
                        }
                    ],
                },
                "meta": {
                    "title": "Agency Landing",
                    "slug": "agency-landing",
                    "description": "High converting agency page",
                },
            },
        }

        create_res = await client.post("/api/v1/pages", json=page_payload, headers=auth_headers)
        assert create_res.status_code == 201
        page_data = create_res.json()
        page_id = page_data["id"]
        assert page_data["title"] == "Agency Landing"
        assert page_data["status"] == "draft"

        try:
            # 2. List pages
            list_res = await client.get("/api/v1/pages", headers=auth_headers)
            assert list_res.status_code == 200
            pages = list_res.json()
            assert any(p["id"] == page_id for p in pages)

            # 3. Update page (save draft with modified title)
            update_res = await client.put(
                f"/api/v1/pages/{page_id}?create_revision=true",
                json={"title": "Agency Landing Pro"},
                headers=auth_headers,
            )
            assert update_res.status_code == 200
            assert update_res.json()["title"] == "Agency Landing Pro"

            # 4. Publish page with admin break-glass justification (Four-Eyes governance compliance)
            pub_res = await client.post(
                f"/api/v1/pages/{page_id}/publish",
                json={"break_glass": True, "reason": "Admin emergency release for operational showcase verification"},
                headers=auth_headers,
            )
            assert pub_res.status_code == 200
            assert pub_res.json()["status"] == "published"
            assert pub_res.headers.get("X-CMS-Data-Origin") in ("pages", "legacy-fallback")

            # 5. Public slug query (unauthenticated)
            slug_res = await client.get(f"/api/v1/pages/slug/{page_data['slug']}")
            assert slug_res.status_code == 200
            assert slug_res.json()["id"] == page_id

            # 6. Check revisions
            rev_res = await client.get(f"/api/v1/pages/{page_id}/revisions", headers=auth_headers)
            assert rev_res.status_code == 200
            revisions = rev_res.json()
            assert len(revisions) >= 2

            # 7. Rollback to first revision
            first_rev_id = revisions[-1]["id"]
            rb_res = await client.post(
                f"/api/v1/pages/{page_id}/rollback/{first_rev_id}",
                headers=auth_headers,
            )
            assert rb_res.status_code == 200
            assert rb_res.json()["title"] == "Agency Landing"
        finally:
            # 8. Clean up created test page
            await client.delete(f"/api/v1/pages/{page_id}", headers=auth_headers)
