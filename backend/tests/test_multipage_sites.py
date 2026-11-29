"""Unit tests for Multi-Page Sites, Scoped CSS Compilation, and Release Snapshot Engine."""

import pytest
from app.schemas.sites import (
    SiteBlockCreate,
    SiteCreate,
    SitePublishRequest,
    SiteThemeSchema,
)
from app.services.css_compiler import compile_scoped_stylesheet, compile_theme_tokens
from app.services.site_service import SiteService, normalize_site_path, _RELEASES_STORE
from fastapi import HTTPException


class DummySupabaseClient:
    """Mock client for unit testing."""
    pass


@pytest.fixture
def dummy_client():
    return DummySupabaseClient()


# =============================================================================
# 1. CSS COMPILER TESTS (3-Layer Compilation)
# =============================================================================

def test_compile_theme_tokens():
    theme = {
        "colors": {
            "primary": "#0b6bcb",
            "background": "#ffffff",
        },
        "fonts": {
            "heading": "Inter, sans-serif",
        },
        "spacing": {
            "unit": "8px",
        },
        "radii": {
            "md": "8px",
        },
    }
    css, chash = compile_theme_tokens(theme)
    assert ":root, .ae-site-theme {" in css
    assert "--ae-color-primary: #0b6bcb;" in css
    assert "--ae-font-heading: Inter, sans-serif;" in css
    assert "--ae-spacing-unit: 8px;" in css
    assert "--ae-radius-md: 8px;" in css
    assert len(chash) == 64


def test_compile_scoped_stylesheet_for_block():
    tree = {
        "root": {
            "id": "header-root",
            "type": "section",
            "styles": {
                "desktop": {"background-color": "#ffffff", "padding": "16px"},
                "mobile": {"padding": "8px"},
            },
            "children": [
                {
                    "id": "header-logo",
                    "type": "heading",
                    "styles": {"desktop": {"font-size": "24px", "color": "#111827"}},
                    "children": [],
                }
            ],
        }
    }
    css, chash = compile_scoped_stylesheet("block", "hdr-123", tree)
    assert ".ae-block-hdr-123 .aether-node-header-root {" in css
    assert "background-color: #ffffff;" in css
    assert ".ae-block-hdr-123 .aether-node-header-logo {" in css
    assert "font-size: 24px;" in css
    assert "@media (max-width: 640px) {" in css
    assert len(chash) == 64


def test_compile_scoped_stylesheet_for_page():
    tree = {
        "root": {
            "id": "page-hero",
            "type": "section",
            "styles": {
                "desktop": {"min-height": "900px", "display": "flex"},
            },
            "children": [],
        }
    }
    css, chash = compile_scoped_stylesheet("page", "pg-999", tree)
    assert ".ae-page-pg-999 .aether-node-page-hero {" in css
    assert "min-height: 900px;" in css
    assert len(chash) == 64


# =============================================================================
# 2. PATH NORMALIZATION & ACYCLICITY TESTS
# =============================================================================

def test_normalize_site_path():
    assert normalize_site_path("") == "/"
    assert normalize_site_path("/") == "/"
    assert normalize_site_path("about") == "/about"
    assert normalize_site_path("/about/") == "/about"
    assert normalize_site_path("//services/web//") == "/services/web"
    assert normalize_site_path("/services/../web") == "/services/web"


def test_verify_acyclicity_self_parent():
    pages = [{"id": "page-1", "parent_id": None}]
    with pytest.raises(HTTPException) as exc:
        SiteService.verify_acyclicity(pages, "page-1", "page-1")
    assert exc.value.status_code == 400
    assert "cannot be its own parent" in exc.value.detail


def test_verify_acyclicity_recursive_loop():
    # Page A (1) is parent of Page B (2). Setting A's parent to B should fail.
    pages = [
        {"id": "p-1", "parent_id": None},
        {"id": "p-2", "parent_id": "p-1"},
    ]
    with pytest.raises(HTTPException) as exc:
        SiteService.verify_acyclicity(pages, "p-1", "p-2")
    assert exc.value.status_code == 400
    assert "Hierarchy cycle detected" in exc.value.detail


# =============================================================================
# 3. SITE & BLOCK CRUD LIFECYCLE
# =============================================================================

@pytest.mark.asyncio
async def test_site_and_block_lifecycle(dummy_client):
    # 1. Create Site
    site = await SiteService.create_site(
        dummy_client,
        SiteCreate(
            name="Acme Corp",
            slug="acme",
            theme=SiteThemeSchema(),
        ),
    )
    assert site["name"] == "Acme Corp"
    assert site["slug"] == "acme"
    site_id = site["id"]

    # 2. Create Global Header Block
    block = await SiteService.create_site_block(
        dummy_client,
        site_id,
        SiteBlockCreate(
            name="Main Header",
            block_type="header",
            json_tree={
                "root": {
                    "id": "nav-root",
                    "type": "section",
                    "styles": {"desktop": {"background-color": "#ffffff"}},
                    "children": [],
                }
            },
        ),
    )
    assert block["name"] == "Main Header"
    assert block["compiled_css"] is not None
    assert f".ae-block-{block['id']}" in block["compiled_css"]

    # 3. List Blocks
    blocks = await SiteService.list_site_blocks(dummy_client, site_id)
    assert len(blocks) >= 1
    assert blocks[0]["id"] == block["id"]


# =============================================================================
# 4. PRE-PUBLISH CHECK & ATOMIC RELEASE TESTS
# =============================================================================

@pytest.mark.asyncio
async def test_prepublish_and_atomic_release(dummy_client):
    # 1. Setup Site
    site = await SiteService.create_site(
        dummy_client,
        SiteCreate(name="Starlight Corp", slug="starlight"),
    )
    site_id = site["id"]

    # 2. Create Header Block
    await SiteService.create_site_block(
        dummy_client,
        site_id,
        SiteBlockCreate(
            name="Global Header",
            block_type="header",
            json_tree={"root": {"id": "gh-1", "type": "section", "styles": {}, "children": []}},
        ),
    )

    # 3. Test Pre-publish Check
    check = await SiteService.prepublish_check(dummy_client, site_id)
    assert check.site_id == site_id
    assert isinstance(check.staged_pages, list)
    assert isinstance(check.draft_excluded_pages, list)

    # 4. Atomic Site Publish
    from app.services.page_service import PageService
    from app.schemas.pages import PageCreate, PageJSONTreeSchema, ComponentNodeSchema, PageMetaSchema

    from uuid import uuid4
    unique_slug = f"home-{uuid4().hex[:6]}"

    # Create a ready page
    page = await PageService.create_page(
        PageCreate(
            title="Home Page",
            slug=unique_slug,
            status="ready",
            site_id=site_id,
            path="/",
            is_home=True,
            json_tree=PageJSONTreeSchema(
                root=ComponentNodeSchema(id="hero-root", name="Hero Section", type="section", styles={"desktop": {"padding": "40px"}}, children=[]),
                meta=PageMetaSchema(title="Home Page", slug=unique_slug),
            ),
        )
    )

    publish_res = await SiteService.publish_site(
        dummy_client,
        site_id,
        SitePublishRequest(
            selected_page_ids=[page["id"]],
            change_summary="First official release",
        ),
    )
    assert publish_res.success is True
    assert publish_res.release_number == 1
    assert publish_res.published_page_count == 1

    # 5. Verify Public Route Resolution
    resolved = await SiteService.resolve_public_path(dummy_client, "starlight", "/")
    assert resolved["is_404"] is False
    assert resolved["page"]["title"] == "Home Page"
    assert resolved["release"]["release_number"] == 1
    assert ":root, .ae-site-theme {" in resolved["theme_css"]

    # 6. Verify 404 for un-published route
    not_found = await SiteService.resolve_public_path(dummy_client, "starlight", "/non-existent")
    assert not_found["is_404"] is True

    # 7. Verify Sitemap & llms.txt
    sitemap = await SiteService.generate_sitemap(dummy_client, "starlight")
    assert "<urlset" in sitemap
    assert "/s/starlight" in sitemap

    llms_txt = await SiteService.generate_llms_txt(dummy_client, "starlight")
    assert "# Starlight Corp" in llms_txt
    assert "Home Page" in llms_txt


@pytest.mark.asyncio
async def test_link_reference_resolution_and_audit(dummy_client):
    """Verifies that internal links stored by reference never break when paths change,
    and broken links to deleted pages or unsafe schemes are caught before publish.
    """
    from app.services.page_service import PageService
    from app.schemas.pages import PageCreate, PageJSONTreeSchema, ComponentNodeSchema, PageMetaSchema
    from uuid import uuid4

    site_suffix = uuid4().hex[:6]
    site = await SiteService.create_site(
        dummy_client,
        SiteCreate(name=f"Link Test Site {site_suffix}", slug=f"link-test-{site_suffix}"),
    )
    site_id = site["id"]

    # 1. Create Target Page (Contact)
    target_page = await PageService.create_page(
        PageCreate(
            title="Contact Us",
            slug="contact",
            status="ready",
            site_id=site_id,
            path="/contact",
            is_home=False,
            json_tree=PageJSONTreeSchema(
                root=ComponentNodeSchema(id="sec-contact", name="Contact", type="section", styles={}, children=[]),
                meta=PageMetaSchema(title="Contact Us", slug="contact"),
            ),
        )
    )
    target_id = target_page["id"]

    # 2. Create Source Page (Home) with 3 links:
    #    a) Reference link to Contact page
    #    b) Broken link to deleted page
    #    c) Malicious javascript: URL
    home_page = await PageService.create_page(
        PageCreate(
            title="Home Page",
            slug="home-link",
            status="ready",
            site_id=site_id,
            path="/",
            is_home=True,
            json_tree=PageJSONTreeSchema(
                root=ComponentNodeSchema(
                    id="sec-home",
                    name="Home Section",
                    type="section",
                    styles={},
                    children=[
                        ComponentNodeSchema(
                            id="btn-contact",
                            name="Contact Button",
                            type="button",
                            props={
                                "label": "Get in Touch",
                                "link": {"type": "page", "pageId": target_id, "anchor": "form"},
                            },
                        ),
                        ComponentNodeSchema(
                            id="btn-broken",
                            name="Broken Button",
                            type="button",
                            props={
                                "label": "Deleted Page",
                                "link": {"type": "page", "pageId": "deleted-page-id-999"},
                            },
                        ),
                        ComponentNodeSchema(
                            id="btn-xss",
                            name="Bad Link",
                            type="button",
                            props={
                                "label": "Attack",
                                "href": "javascript:alert(1)",
                            },
                        ),
                    ],
                ),
                meta=PageMetaSchema(title="Home Page", slug="home-link"),
            ),
        )
    )

    # 3. Audit Prepublish Check
    audit = await SiteService.prepublish_check(dummy_client, site_id)
    assert len(audit.linter_warnings) >= 2
    # Flagged broken link
    assert any("deleted-page-id-999" in w for w in audit.linter_warnings)
    # Flagged unsafe scheme
    assert any("unsafe URL scheme" in w or "javascript:" in w for w in audit.linter_warnings)

    # 4. Now rename the Contact page's path to "/reach-us" via PageService
    from app.schemas.pages import PageUpdate
    await PageService.update_page(target_id, PageUpdate(path="/reach-us"))

    # 5. Publish site and verify automatic path resolution
    publish_res = await SiteService.publish_site(
        dummy_client,
        site_id,
        SitePublishRequest(
            selected_page_ids=[home_page["id"], target_page["id"]],
            change_summary="Published with internal page links",
        ),
    )
    assert publish_res.success is True

    # 6. Check release manifest: Home page button must resolve to new path "/reach-us#form"
    manifest = _RELEASES_STORE[site_id][-1]["manifest"]
    home_manifest = manifest["/"]["json_tree"]
    home_children = home_manifest["root"]["children"]
    contact_btn = next(c for c in home_children if c["id"] == "btn-contact")

    # Link reference resolved into props.href seamlessly!
    assert contact_btn["props"]["href"] == "/reach-us#form"
    assert contact_btn["props"]["target"] == "_self"


@pytest.mark.asyncio
async def test_resilient_page_autosave_and_publish(dummy_client):
    """Verifies that autosave (PUT /api/pages/:id) and publish succeed without 500 errors."""
    from app.services.page_service import PageService
    from app.schemas.pages import PageCreate, PageUpdate

    # 1. Create a page with site_id
    site = await SiteService.create_site(
        dummy_client,
        SiteCreate(name="Resilience Test Site", slug=f"resilience-site-{uuid4().hex[:6]}")
    )
    site_id = site["id"]

    page = await PageService.create_page(
        PageCreate(
            title="Resilient Page",
            slug=f"resilient-page-{uuid4().hex[:6]}",
            site_id=site_id,
            path="/resilient",
            json_tree={
                "version": "1.0.0",
                "root": {
                    "id": "root",
                    "type": "section",
                    "name": "Section",
                    "category": "layout",
                    "children": [
                        {
                            "id": "heading-1",
                            "type": "heading",
                            "name": "Heading",
                            "category": "basics",
                            "props": {"text": "Autosave Working"},
                            "styles": {"desktop": {}},
                        }
                    ],
                },
                "meta": {"title": "Resilient Page", "slug": "resilient"},
            },
        )
    )
    page_id = page["id"]

    # 2. Simulate autosave PUT /api/pages/:page_id with site_id
    updated = await PageService.update_page(
        page_id,
        PageUpdate(
            title="Resilient Page Updated",
            slug=page["slug"],
            site_id=site_id,
            json_tree={
                "version": "1.0.0",
                "root": {
                    "id": "root",
                    "type": "section",
                    "name": "Section",
                    "category": "layout",
                    "children": [
                        {
                            "id": "heading-1",
                            "type": "heading",
                            "name": "Heading",
                            "category": "basics",
                            "props": {"text": "Autosave Working Flawlessly"},
                            "styles": {"desktop": {}},
                        }
                    ],
                },
                "meta": {"title": "Resilient Page Updated", "slug": page["slug"], "site_id": site_id},
            },
        )
    )
    assert updated["id"] == page_id
    assert updated["title"] == "Resilient Page Updated"
    assert updated["site_id"] == site_id

    # 3. Simulate single page publish
    pub_res = await PageService.publish_page(page_id)
    assert pub_res["status"] == "published"
    assert pub_res["compiled_css"] is not None

    # 4. Simulate atomic site publish
    site_pub = await SiteService.publish_site(
        dummy_client,
        site_id,
        SitePublishRequest(
            selected_page_ids=[page_id],
            change_summary="Atomic site release test"
        ),
    )
    assert site_pub.success is True
    assert site_pub.published_page_count == 1


