"""Integration tests for Unified User Access Model on Visual Page Builder.
Verifies that any authenticated user can create, update, and publish visual pages directly.
"""

import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.core.security import create_access_token


@pytest.fixture
def user_headers():
    token = create_access_token({
        "sub": "3eceac71-43ed-41f5-a571-aa43880b8947",
        "email": "user@aethercms.dev",
        "role": "user",
    })
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def another_user_headers():
    token = create_access_token({
        "sub": "6e7aaa0b-be82-4622-a81c-b7a1ddd24201",
        "email": "another@aethercms.dev",
        "role": "user",
    })
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_unified_user_access_lifecycle(user_headers, another_user_headers):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Unauthenticated requests to create page MUST fail with 401
        unauth_res = await client.post(
            "/api/v1/pages",
            json={
                "title": "Unauth Page",
                "slug": "unauth-page",
                "status": "draft",
                "json_tree": {
                    "version": "1.0.0",
                    "root": {"id": "root-1", "type": "section", "name": "Sec", "props": {}, "children": []},
                    "meta": {"title": "Unauth", "slug": "unauth-page"},
                },
            },
        )
        assert unauth_res.status_code == 401

        # 2. Authenticated user creates a page
        create_res = await client.post(
            "/api/v1/pages",
            json={
                "title": "Unified User Showcase",
                "slug": "unified-showcase",
                "status": "draft",
                "json_tree": {
                    "version": "1.0.0",
                    "root": {
                        "id": "root-showcase",
                        "type": "section",
                        "name": "Sec",
                        "category": "layout",
                        "props": {},
                        "children": [],
                    },
                    "meta": {"title": "Showcase", "slug": "unified-showcase"},
                },
            },
            headers=user_headers,
        )
        assert create_res.status_code == 201
        page_id = create_res.json()["id"]

        try:
            # 3. Direct publishing: The user can publish their own page directly!
            pub_res = await client.post(f"/api/v1/pages/{page_id}/publish", headers=user_headers)
            assert pub_res.status_code == 200
            assert pub_res.json()["status"] == "published"
            assert pub_res.json()["compiled_css"] is not None

            # 4. Another authenticated user can also collaborate and edit
            edit_res = await client.put(
                f"/api/v1/pages/{page_id}",
                json={"title": "Unified User Showcase Updated"},
                headers=another_user_headers,
            )
            assert edit_res.status_code == 200
            assert edit_res.json()["title"] == "Unified User Showcase Updated"

            # 5. Public slug retrieval works
            slug_res = await client.get("/api/v1/pages/slug/unified-showcase")
            assert slug_res.status_code == 200
            assert slug_res.json()["id"] == page_id

        finally:
            await client.delete(f"/api/v1/pages/{page_id}", headers=user_headers)

