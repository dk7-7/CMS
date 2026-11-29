"""Integration tests for CMS Collections endpoints."""

import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.core.security import create_access_token


@pytest.fixture
def auth_headers():
    token = create_access_token({"sub": "a7edbb2d-3ae0-4c99-986e-6900f049e7b2", "email": "admin@aethercms.dev", "role": "admin"})
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_collections_crud_api(auth_headers):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. List collections
        list_res = await client.get("/api/v1/collections", headers=auth_headers)
        assert list_res.status_code == 200
        collections = list_res.json()
        assert len(collections) >= 1  # seeded blog-posts

        # 2. Create custom collection
        col_payload = {
            "name": "Team Members",
            "slug": "team-members-test",
            "description": "Company team roster",
            "fields": [
                {"name": "Full Name", "key": "full_name", "type": "text", "required": True},
                {"name": "Role", "key": "role", "type": "text", "required": True},
                {"name": "Avatar URL", "key": "avatar_url", "type": "image", "required": False},
            ],
        }
        create_res = await client.post("/api/v1/collections", json=col_payload, headers=auth_headers)
        assert create_res.status_code == 201
        col_data = create_res.json()
        col_id = col_data["id"]

        try:
            # 3. Add an item
            item_payload = {
                "data": {"full_name": "Ada Lovelace", "role": "First Programmer", "avatar_url": ""},
                "status": "published",
            }
            item_res = await client.post(
                f"/api/v1/collections/{col_data['slug']}/items",
                json=item_payload,
                headers=auth_headers,
            )
            assert item_res.status_code == 201
            item_data = item_res.json()
            assert item_data["data"]["full_name"] == "Ada Lovelace"

            # 4. List items (public endpoint)
            items_list_res = await client.get(f"/api/v1/collections/{col_data['slug']}/items")
            assert items_list_res.status_code == 200
            assert len(items_list_res.json()) >= 1
        finally:
            # Clean up
            await client.delete(f"/api/v1/collections/{col_id}", headers=auth_headers)
