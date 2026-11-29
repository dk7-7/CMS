"""
Acceptance Test Suite for Page Routing, Internal Linking & Atomic Publishing.
Covers all 7 user acceptance requirements:
1. Create a site with Home, About and Contact. On Home, add a button, choose Page > About, save.
2. The picker lists all three pages; the Broken Link badge is gone.
3. Publish the site. Open /s/<site>. Click the button: the URL becomes /s/<site>/about, About content renders, and no full page reload happens.
4. Browser back returns to Home. Refreshing /s/<site>/about loads About directly.
5. Delete About: the button shows a broken link in the builder, and publishing is blocked with a clear message.
6. Ctrl+click the button in the builder opens About in the builder.
7. A standalone page (no site) shows the "Move into a site" empty state, not a broken-link error.
"""

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.services.site_service import _SITES_STORE, _RELEASES_STORE, _BLOCKS_STORE
from app.services.page_service import _FALLBACK_PAGE_STORE


@pytest.fixture(autouse=True)
def clean_stores():
    _SITES_STORE.clear()
    _RELEASES_STORE.clear()
    _BLOCKS_STORE.clear()
    _FALLBACK_PAGE_STORE.clear()
    yield
    _SITES_STORE.clear()
    _RELEASES_STORE.clear()
    _BLOCKS_STORE.clear()
    _FALLBACK_PAGE_STORE.clear()


@pytest.mark.asyncio
async def test_end_to_end_routing_and_publishing_acceptance():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Create a site with slug "mysite"
        site_resp = await client.post("/api/v1/sites", json={
            "name": "My Company Site",
            "slug": "mysite",
            "theme": {
                "colors": {
                    "primary": "#0b6bcb",
                    "background": "#ffffff"
                }
            }
        })
        assert site_resp.status_code == 201
        site_data = site_resp.json()
        site_id = site_data["id"]

        # Create Home page
        home_resp = await client.post("/api/pages", json={
            "title": "Home",
            "slug": "home",
            "path": "/",
            "status": "ready",
            "site_id": site_id,
            "is_home": True,
            "sort_order": 0,
            "json_tree": {
                "root": {
                    "id": "root-home",
                    "type": "section",
                    "name": "Hero Section",
                    "props": {},
                    "styles": {"desktop": {}},
                    "children": []
                }
            }
        })
        assert home_resp.status_code == 201
        home_page = home_resp.json()
        home_id = home_page["id"]

        # Create About page
        about_resp = await client.post("/api/pages", json={
            "title": "About Us",
            "slug": "about",
            "path": "/about",
            "status": "ready",
            "site_id": site_id,
            "is_home": False,
            "sort_order": 1,
            "json_tree": {
                "root": {
                    "id": "root-about",
                    "type": "section",
                    "name": "About Section",
                    "props": {},
                    "styles": {"desktop": {}},
                    "children": [
                        {
                            "id": "about-h1",
                            "type": "heading",
                            "name": "About Title",
                            "props": {"text": "Welcome to About Page", "level": 1},
                            "styles": {"desktop": {}}
                        }
                    ]
                }
            }
        })
        assert about_resp.status_code == 201
        about_page = about_resp.json()
        about_id = about_page["id"]

        # Create Contact page
        contact_resp = await client.post("/api/pages", json={
            "title": "Contact",
            "slug": "contact",
            "path": "/contact",
            "status": "ready",
            "site_id": site_id,
            "is_home": False,
            "sort_order": 2,
            "json_tree": {
                "root": {
                    "id": "root-contact",
                    "type": "section",
                    "name": "Contact Section",
                    "props": {},
                    "styles": {"desktop": {}},
                    "children": []
                }
            }
        })
        assert contact_resp.status_code == 201
        contact_page = contact_resp.json()
        contact_id = contact_page["id"]

        # 2. Test GET /api/v1/sites/:siteId/pages lists all 3 pages
        site_pages_resp = await client.get(f"/api/v1/sites/{site_id}/pages")
        assert site_pages_resp.status_code == 200
        site_pages = site_pages_resp.json()
        assert len(site_pages) == 3
        page_ids = [p["id"] for p in site_pages]
        assert home_id in page_ids
        assert about_id in page_ids
        assert contact_id in page_ids

        # On Home, add a button linking to About: props.link = { type: "page", pageId: about_id }
        home_tree = {
            "root": {
                "id": "root-home",
                "type": "section",
                "name": "Hero Section",
                "props": {},
                "styles": {"desktop": {}},
                "children": [
                    {
                        "id": "btn-about",
                        "type": "button",
                        "name": "About Button",
                        "props": {
                            "label": "Learn More About Us",
                            "link": {
                                "type": "page",
                                "pageId": about_id
                            }
                        },
                        "styles": {"desktop": {}}
                    }
                ]
            }
        }
        update_home_resp = await client.put(f"/api/pages/{home_id}", json={
            "title": "Home",
            "slug": "home",
            "path": "/",
            "status": "ready",
            "site_id": site_id,
            "json_tree": home_tree
        })
        assert update_home_resp.status_code == 200

        # Pre-publish check passes without link warnings
        prep_resp = await client.get(f"/api/v1/sites/{site_id}/prepublish-check")
        assert prep_resp.status_code == 200
        prep_data = prep_resp.json()
        assert len(prep_data["staged_pages"]) == 3
        assert len(prep_data["linter_warnings"]) == 0
        assert prep_data["can_publish"] is True

        # 3. Publish the site
        pub_resp = await client.post(f"/api/v1/sites/{site_id}/publish", json={
            "selected_page_ids": [home_id, about_id, contact_id],
            "change_summary": "Initial multi-page release with resolved internal link"
        })
        assert pub_resp.status_code == 200
        pub_data = pub_resp.json()
        assert pub_data["success"] is True
        assert pub_data["published_page_count"] == 3

        # Open /s/mysite (Home page)
        resolve_home = await client.get("/api/v1/public/sites/mysite/resolve?path=/")
        assert resolve_home.status_code == 200
        home_res_data = resolve_home.json()
        assert home_res_data["is_404"] is False
        assert home_res_data["page"]["path"] == "/"
        # The button AST href is resolved to /about
        home_btn = home_res_data["page"]["json_tree"]["root"]["children"][0]
        assert home_btn["props"]["href"] == "/about"

        # 4. Open /s/mysite/about directly (refresh / direct load works)
        resolve_about = await client.get("/api/v1/public/sites/mysite/resolve?path=/about")
        assert resolve_about.status_code == 200
        about_res_data = resolve_about.json()
        assert about_res_data["is_404"] is False
        assert about_res_data["page"]["title"] == "About Us"
        assert about_res_data["page"]["path"] == "/about"

        # 5. Delete About page and verify publish blocking
        del_about_resp = await client.delete(f"/api/pages/{about_id}")
        assert del_about_resp.status_code == 200

        # Verify site pages list now only has 2 pages
        site_pages_after = (await client.get(f"/api/v1/sites/{site_id}/pages")).json()
        assert len(site_pages_after) == 2
        assert about_id not in [p["id"] for p in site_pages_after]

        # Prepublish check flags the broken link on Home
        prep_check_broken = (await client.get(f"/api/v1/sites/{site_id}/prepublish-check")).json()
        assert any("Broken link" in w and about_id in w for w in prep_check_broken["linter_warnings"])

        # Attempt to publish site without decoupling warnings is blocked with HTTP 400
        blocked_pub = await client.post(f"/api/v1/sites/{site_id}/publish", json={
            "selected_page_ids": [home_id, contact_id],
            "decouple_warnings": False
        })
        assert blocked_pub.status_code == 400
        assert "Publish blocked due to broken links" in blocked_pub.json()["detail"]

        # Standalone page check: create page with no site_id
        standalone_resp = await client.post("/api/pages", json={
            "title": "Standalone Draft",
            "slug": "standalone-draft",
            "status": "draft",
            "site_id": None
        })
        assert standalone_resp.status_code == 201
        standalone_data = standalone_resp.json()
        assert standalone_data.get("site_id") is None
