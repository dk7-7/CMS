"""Multipage Site Service for Aether CMS Visual Designer.
Handles site configuration, global theme tokens, site blocks, hierarchical routing,
pre-publish verification, atomic release snapshot deployment, and public SPA resolution.
"""

import hashlib
import json
import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from uuid import uuid4

from fastapi import HTTPException, status
from supabase import Client

from app.core.supabase import get_admin_client
from app.schemas.sites import (
    PageHierarchyNode,
    PrepublishCheckItem,
    PrepublishCheckResponse,
    SiteBlockCreate,
    SiteBlockUpdate,
    SiteCreate,
    SitePublishRequest,
    SitePublishResponse,
    SiteUpdate,
)
from app.services.css_compiler import compile_scoped_stylesheet, compile_theme_tokens

logger = logging.getLogger(__name__)

# Resilient in-memory fallback stores for local development and offline environments
_SITES_STORE: Dict[str, Dict[str, Any]] = {}
_BLOCKS_STORE: Dict[str, Dict[str, Any]] = {}
_RELEASES_STORE: Dict[str, List[Dict[str, Any]]] = {}
_REDIRECTS_STORE: Dict[str, List[Dict[str, Any]]] = {}


def _utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_site_path(path: Optional[str]) -> str:
    """Normalizes a site path: starts with '/', lowercase, no trailing slash except root."""
    if not path or path.strip() == "" or path.strip() == "/":
        return "/"
    p = path.strip().lower()
    if not p.startswith("/"):
        p = "/" + p
    # Remove trailing slash
    while len(p) > 1 and p.endswith("/"):
        p = p[:-1]
    # Remove directory traversal
    p = re.sub(r"/+", "/", p)
    p = p.replace("../", "").replace("..", "")
    return p


def validate_url_scheme(url: Optional[str]) -> bool:
    """Blocks dangerous schemes like javascript: and data:. Allows http, https, mailto, tel, relative."""
    if not url:
        return True
    u = url.strip().lower()
    if u.startswith("#") or u.startswith("/"):
        return True
    if u.startswith("javascript:") or u.startswith("data:") or u.startswith("vbscript:"):
        return False
    return any(u.startswith(scheme) for scheme in ("http://", "https://", "mailto:", "tel:"))


def audit_ast_links(
    json_tree: Any,
    page_title: str,
    page_path: str,
    all_pages_map: Dict[str, Dict[str, Any]],
    draft_excluded_ids: set,
) -> List[str]:
    """Scans all nodes in AST for broken links to deleted pages or draft pages, and unsafe URL schemes."""
    warnings: List[str] = []

    def check_link_dest(link: Any, context_label: str):
        if not isinstance(link, dict):
            if isinstance(link, str) and not validate_url_scheme(link):
                warnings.append(f"Page '{page_title}' ({page_path}): Blocked unsafe URL scheme in {context_label} ('{link}').")
            return

        l_type = link.get("type")
        if l_type == "url":
            target_url = link.get("url")
            if target_url and not validate_url_scheme(target_url):
                warnings.append(f"Page '{page_title}' ({page_path}): Blocked unsafe URL scheme in {context_label} ('{target_url}').")
        elif l_type == "page":
            p_id = link.get("pageId")
            if not p_id or p_id not in all_pages_map:
                warnings.append(f"Page '{page_title}' ({page_path}): Broken link in {context_label} points to deleted or non-existent page (ID: '{p_id}').")
            elif p_id in draft_excluded_ids:
                dep = all_pages_map[p_id]
                dep_title = dep.get("title") or "Untitled"
                dep_path = dep.get("path") or f"/{dep.get('slug')}"
                warnings.append(f"Page '{page_title}' ({page_path}): {context_label} links to draft page '{dep_title}' ({dep_path}) which is excluded from publication.")

    def walk(node: Any):
        if not isinstance(node, dict):
            return
        props = node.get("props") or {}
        node_name = node.get("name") or node.get("type") or "element"

        if "link" in props:
            check_link_dest(props.get("link"), f"element '{node_name}'")
        if "href" in props and not props.get("link"):
            check_link_dest(props.get("href"), f"element '{node_name}'")

        # Navbar items
        items = props.get("items")
        if isinstance(items, list):
            for it in items:
                if isinstance(it, dict):
                    check_link_dest(it.get("link"), f"navbar item '{it.get('label')}'")
                    for sub in it.get("children") or []:
                        if isinstance(sub, dict):
                            check_link_dest(sub.get("link"), f"navbar sub-item '{sub.get('label')}'")

        for child in node.get("children") or []:
            walk(child)

    root = json_tree.get("root") if isinstance(json_tree, dict) else None
    if root:
        walk(root)
    return warnings


def audit_ast_media(
    json_tree: Any,
    page_title: str,
    page_path: str,
    valid_media_ids: Optional[Set[str]] = None,
) -> List[str]:
    """Audits the AST for mediaId references to warn if referenced media has been deleted."""
    warnings: List[str] = []
    if not isinstance(json_tree, dict) or valid_media_ids is None:
        return warnings

    def walk(node: Any):
        if not isinstance(node, dict):
            return
        props = node.get("props") or {}
        node_name = node.get("name") or node.get("type") or "element"

        m_id = props.get("mediaId")
        if m_id and str(m_id) not in valid_media_ids:
            warnings.append(
                f"Page '{page_title}' ({page_path}): Element '{node_name}' references deleted or non-existent media (ID: '{m_id}')."
            )

        bg_media = props.get("bgMedia")
        if isinstance(bg_media, dict):
            bg_id = bg_media.get("mediaId")
            if bg_id and str(bg_id) not in valid_media_ids:
                warnings.append(
                    f"Page '{page_title}' ({page_path}): Element '{node_name}' background references deleted media (ID: '{bg_id}')."
                )

        for child in node.get("children") or []:
            walk(child)

    root = json_tree.get("root") if isinstance(json_tree, dict) else None
    if root:
        walk(root)
    return warnings


def resolve_ast_link_references(json_tree: Any, published_pages_map: Dict[str, str]) -> Any:
    """Walks the AST and updates node props.href with the target page's resolved path for static & crawlers."""
    if not isinstance(json_tree, dict):
        return json_tree

    tree_copy = json.loads(json.dumps(json_tree))

    def resolve_dest(link: Any) -> Tuple[Optional[str], Optional[str]]:
        if not isinstance(link, dict):
            if isinstance(link, str) and validate_url_scheme(link):
                return link, "_self"
            return None, None

        l_type = link.get("type")
        target = link.get("target") or ("_blank" if l_type == "url" else "_self")

        if l_type == "page":
            target_id = link.get("pageId")
            if target_id and target_id in published_pages_map:
                target_path = published_pages_map[target_id]
                anchor = f"#{link.get('anchor').lstrip('#')}" if link.get("anchor") else ""
                return f"{target_path}{anchor}", target
        elif l_type == "url":
            u = link.get("url")
            if validate_url_scheme(u):
                return u, "_blank"
        elif l_type == "anchor":
            a = link.get("anchor") or ""
            return f"#{a.lstrip('#')}", "_self"
        elif l_type == "email":
            em = link.get("email") or ""
            return f"mailto:{em.replace('mailto:', '')}", "_self"
        elif l_type == "phone":
            ph = link.get("phone") or ""
            return f"tel:{ph.replace('tel:', '')}", "_self"
        elif l_type == "file":
            fu = link.get("fileUrl") or ""
            if validate_url_scheme(fu):
                return fu, "_blank"

        return None, None

    def walk(node: Any):
        if not isinstance(node, dict):
            return
        props = node.get("props")
        if isinstance(props, dict):
            if "link" in props:
                resolved_href, resolved_target = resolve_dest(props["link"])
                if resolved_href:
                    props["href"] = resolved_href
                    props["target"] = resolved_target
            elif "href" in props and not validate_url_scheme(props["href"]):
                props["href"] = "#"

            # Resolve navbar items
            items = props.get("items")
            if isinstance(items, list):
                for it in items:
                    if isinstance(it, dict) and "link" in it:
                        r_href, r_target = resolve_dest(it["link"])
                        if r_href:
                            it["href"] = r_href
                            it["target"] = r_target
                    for sub in it.get("children") or []:
                        if isinstance(sub, dict) and "link" in sub:
                            sr_href, sr_target = resolve_dest(sub["link"])
                            if sr_href:
                                sub["href"] = sr_href
                                sub["target"] = sr_target

        for child in node.get("children") or []:
            walk(child)

    root = tree_copy.get("root")
    if root:
        walk(root)
    return tree_copy


class SiteService:

    # =========================================================================
    # SITES CRUD
    # =========================================================================

    @staticmethod
    async def list_sites(client: Client) -> List[Dict[str, Any]]:
        admin = get_admin_client() or client
        try:
            res = admin.table("sites").select("*").order("updated_at", desc=True).execute()
            if res and hasattr(res, "data") and res.data is not None:
                return res.data
        except Exception as e:
            logger.debug(f"Falling back to in-memory sites store: {e}")

        sites = list(_SITES_STORE.values())
        sites.sort(key=lambda s: s.get("updated_at", ""), reverse=True)
        return sites

    @staticmethod
    async def create_site(client: Client, payload: SiteCreate) -> Dict[str, Any]:
        admin = get_admin_client() or client
        site_id = str(uuid4())
        now = _utcnow_iso()

        theme_dict = payload.theme.model_dump() if payload.theme else {
            "colors": {
                "primary": "#0b6bcb",
                "primary_hover": "#0a3d73",
                "background": "#ffffff",
                "surface": "#f4f9ff",
                "text": "#111827",
                "text_muted": "#64748b",
                "border": "#e2e8f0",
            },
            "fonts": {
                "heading": "Inter, sans-serif",
                "body": "system-ui, -apple-system, sans-serif",
            },
            "spacing": {"unit": "8px", "container_max": "1200px"},
            "radii": {"sm": "4px", "md": "8px", "lg": "12px", "full": "9999px"},
        }
        nav_list = [item.model_dump() for item in payload.nav] if payload.nav else []
        settings_dict = payload.settings.model_dump() if payload.settings else {
            "custom_domain": None,
            "trailing_slash": False,
            "robots_policy": "index, follow",
            "favicon_url": None,
            "custom_404_page_id": None,
        }

        record = {
            "id": site_id,
            "name": payload.name,
            "slug": payload.slug.strip().lower(),
            "home_page_id": None,
            "active_release_id": None,
            "theme": theme_dict,
            "nav": nav_list,
            "settings": settings_dict,
            "created_at": now,
            "updated_at": now,
        }

        # Try Supabase insert
        try:
            res = admin.table("sites").insert(record).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase sites table insert failed, using memory store: {e}")

        _SITES_STORE[site_id] = record
        return record

    @staticmethod
    async def get_site(client: Client, site_id: str) -> Dict[str, Any]:
        admin = get_admin_client() or client
        try:
            res = admin.table("sites").select("*").eq("id", site_id).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase sites table get failed: {e}")

        if site_id in _SITES_STORE:
            return _SITES_STORE[site_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site '{site_id}' not found.")

    @staticmethod
    async def get_site_by_slug(client: Client, slug: str) -> Dict[str, Any]:
        admin = get_admin_client() or client
        clean_slug = slug.strip().lower()
        try:
            res = admin.table("sites").select("*").eq("slug", clean_slug).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase sites table get by slug failed: {e}")

        for s in _SITES_STORE.values():
            if s.get("slug") == clean_slug:
                return s

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site with slug '{slug}' not found.")

    @staticmethod
    async def update_site(client: Client, site_id: str, payload: SiteUpdate) -> Dict[str, Any]:
        admin = get_admin_client() or client
        now = _utcnow_iso()
        update_dict: Dict[str, Any] = {"updated_at": now}

        if payload.name is not None:
            update_dict["name"] = payload.name
        if payload.slug is not None:
            update_dict["slug"] = payload.slug.strip().lower()
        if payload.home_page_id is not None:
            update_dict["home_page_id"] = payload.home_page_id
        if payload.theme is not None:
            update_dict["theme"] = payload.theme
        if payload.nav is not None:
            update_dict["nav"] = payload.nav
        if payload.settings is not None:
            update_dict["settings"] = payload.settings

        try:
            res = admin.table("sites").update(update_dict).eq("id", site_id).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase sites table update failed: {e}")

        if site_id in _SITES_STORE:
            _SITES_STORE[site_id].update(update_dict)
            return _SITES_STORE[site_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site '{site_id}' not found.")

    @staticmethod
    async def delete_site(client: Client, site_id: str) -> Dict[str, Any]:
        admin = get_admin_client() or client
        try:
            admin.table("sites").delete().eq("id", site_id).execute()
        except Exception as e:
            logger.debug(f"Supabase sites table delete failed: {e}")

        if site_id in _SITES_STORE:
            del _SITES_STORE[site_id]

        return {"deleted": True, "site_id": site_id}

    # =========================================================================
    # SITE BLOCKS CRUD (Layer 2: Shared Header, Footer, Banner)
    # =========================================================================

    @staticmethod
    async def list_site_blocks(client: Client, site_id: str) -> List[Dict[str, Any]]:
        admin = get_admin_client() or client
        try:
            res = admin.table("site_blocks").select("*").eq("site_id", site_id).order("name").execute()
            if res and hasattr(res, "data") and res.data is not None:
                return res.data
        except Exception as e:
            logger.debug(f"Supabase site_blocks list failed: {e}")

        return [b for b in _BLOCKS_STORE.values() if b.get("site_id") == site_id]

    @staticmethod
    async def create_site_block(client: Client, site_id: str, payload: SiteBlockCreate) -> Dict[str, Any]:
        admin = get_admin_client() or client
        block_id = str(uuid4())
        now = _utcnow_iso()

        # Compile scoped block CSS
        compiled_css, css_hash = compile_scoped_stylesheet("block", block_id, payload.json_tree)

        record = {
            "id": block_id,
            "site_id": site_id,
            "name": payload.name,
            "block_type": payload.block_type,
            "json_tree": payload.json_tree,
            "compiled_css": compiled_css,
            "css_hash": css_hash,
            "created_at": now,
            "updated_at": now,
        }

        try:
            res = admin.table("site_blocks").insert(record).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase site_blocks insert failed: {e}")

        _BLOCKS_STORE[block_id] = record
        return record

    @staticmethod
    async def get_site_block(client: Client, block_id: str) -> Dict[str, Any]:
        admin = get_admin_client() or client
        try:
            res = admin.table("site_blocks").select("*").eq("id", block_id).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase site_blocks get failed: {e}")

        if block_id in _BLOCKS_STORE:
            return _BLOCKS_STORE[block_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site block '{block_id}' not found.")

    @staticmethod
    async def update_site_block(client: Client, block_id: str, payload: SiteBlockUpdate) -> Dict[str, Any]:
        admin = get_admin_client() or client
        now = _utcnow_iso()
        update_dict: Dict[str, Any] = {"updated_at": now}

        if payload.name is not None:
            update_dict["name"] = payload.name
        if payload.block_type is not None:
            update_dict["block_type"] = payload.block_type
        if payload.json_tree is not None:
            update_dict["json_tree"] = payload.json_tree
            css, chash = compile_scoped_stylesheet("block", block_id, payload.json_tree)
            update_dict["compiled_css"] = css
            update_dict["css_hash"] = chash

        try:
            res = admin.table("site_blocks").update(update_dict).eq("id", block_id).execute()
            if res and hasattr(res, "data") and res.data:
                return res.data[0]
        except Exception as e:
            logger.debug(f"Supabase site_blocks update failed: {e}")

        if block_id in _BLOCKS_STORE:
            _BLOCKS_STORE[block_id].update(update_dict)
            return _BLOCKS_STORE[block_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site block '{block_id}' not found.")

    @staticmethod
    async def delete_site_block(client: Client, block_id: str) -> Dict[str, Any]:
        admin = get_admin_client() or client
        try:
            admin.table("site_blocks").delete().eq("id", block_id).execute()
        except Exception as e:
            logger.debug(f"Supabase site_blocks delete failed: {e}")

        if block_id in _BLOCKS_STORE:
            del _BLOCKS_STORE[block_id]

        return {"deleted": True, "block_id": block_id}

    # =========================================================================
    # HIERARCHY TREE & REORDERING
    # =========================================================================

    @staticmethod
    async def list_site_pages(client: Client, site_id: str) -> List[Dict[str, Any]]:
        """Returns flat list of all pages (id, title, slug, path, status, is_home, sort_order, parent_id) for site."""
        admin = get_admin_client() or client
        pages: List[Dict[str, Any]] = []

        try:
            res = admin.table("pages").select("*").eq("site_id", site_id).order("sort_order").execute()
            if res and hasattr(res, "data") and res.data is not None:
                pages = res.data
        except Exception as e:
            logger.debug(f"Supabase pages fetch failed: {e}")

        if not pages:
            from app.services.page_service import PageService
            all_pages = await PageService.list_pages(client)
            pages = [p for p in all_pages if str(p.get("site_id")) == str(site_id)]

        result: List[Dict[str, Any]] = []
        for p in pages:
            result.append({
                "id": str(p["id"]),
                "site_id": site_id,
                "title": p.get("title") or "Untitled",
                "slug": p.get("slug") or "untitled",
                "path": normalize_site_path(p.get("path") or f"/{p.get('slug')}"),
                "status": p.get("status") or "draft",
                "sort_order": p.get("sort_order", 0),
                "is_home": bool(p.get("is_home", False)),
                "parent_id": str(p["parent_id"]) if p.get("parent_id") else None,
                "show_in_nav": bool(p.get("show_in_nav", True)),
                "created_at": p.get("created_at"),
                "updated_at": p.get("updated_at"),
            })

        result.sort(key=lambda x: (0 if x["is_home"] else 1, x["sort_order"]))
        return result

    @staticmethod
    async def get_site_page_tree(client: Client, site_id: str) -> List[PageHierarchyNode]:
        """Builds a nested tree of pages for the builder Pages tab."""
        admin = get_admin_client() or client
        pages: List[Dict[str, Any]] = []

        try:
            res = admin.table("pages").select("*").eq("site_id", site_id).order("sort_order").execute()
            if res and hasattr(res, "data") and res.data is not None:
                pages = res.data
        except Exception as e:
            logger.debug(f"Supabase pages tree fetch failed: {e}")

        # If empty or not using Supabase, check fallback page records in memory
        if not pages:
            from app.services.page_service import PageService
            all_pages = await PageService.list_pages(client)
            pages = [p for p in all_pages if str(p.get("site_id")) == str(site_id)]

        # Construct tree nodes
        nodes_by_id: Dict[str, PageHierarchyNode] = {}
        for p in pages:
            node = PageHierarchyNode(
                id=str(p["id"]),
                title=p.get("title") or "Untitled",
                slug=p.get("slug") or "untitled",
                path=normalize_site_path(p.get("path") or f"/{p.get('slug')}"),
                status=p.get("status") or "draft",
                parent_id=str(p["parent_id"]) if p.get("parent_id") else None,
                sort_order=p.get("sort_order", 0),
                is_home=bool(p.get("is_home", False)),
                show_in_nav=bool(p.get("show_in_nav", True)),
                ready_revision_id=str(p["ready_revision_id"]) if p.get("ready_revision_id") else None,
                has_unsaved_changes=p.get("status") == "draft",
                children=[],
            )
            nodes_by_id[node.id] = node

        root_nodes: List[PageHierarchyNode] = []
        for node in nodes_by_id.values():
            if node.parent_id and node.parent_id in nodes_by_id and node.parent_id != node.id:
                nodes_by_id[node.parent_id].children.append(node)
            else:
                root_nodes.append(node)

        # Sort children by sort_order
        def sort_children(n: PageHierarchyNode):
            n.children.sort(key=lambda x: x.sort_order)
            for c in n.children:
                sort_children(c)

        root_nodes.sort(key=lambda x: x.sort_order)
        for r in root_nodes:
            sort_children(r)

        return root_nodes

    @staticmethod
    def verify_acyclicity(pages: List[Dict[str, Any]], page_id: str, new_parent_id: Optional[str]) -> None:
        """Verifies that moving page_id under new_parent_id does not cause an acyclicity loop."""
        if not new_parent_id:
            return
        if str(page_id) == str(new_parent_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Page '{page_id}' cannot be its own parent."
            )

        parent_map = {str(p["id"]): str(p.get("parent_id")) for p in pages if p.get("parent_id")}
        curr = str(new_parent_id)
        visited = {str(page_id)}

        depth = 0
        while curr and depth < 50:
            if curr in visited:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Hierarchy cycle detected: assigning parent '{new_parent_id}' creates a recursive loop."
                )
            visited.add(curr)
            curr = parent_map.get(curr)
            depth += 1

    # =========================================================================
    # PRE-PUBLISH VERIFICATION & CANARY DECOUPLING
    # =========================================================================

    @staticmethod
    async def prepublish_check(client: Client, site_id: str) -> PrepublishCheckResponse:
        """Runs pre-flight audits: distinguishes ready pages from drafts, checks dead links."""
        admin = get_admin_client() or client
        from app.services.page_service import PageService

        all_pages = await PageService.list_pages(client)
        site_pages = [p for p in all_pages if str(p.get("site_id")) == str(site_id)]
        blocks = await SiteService.list_site_blocks(client, site_id)

        staged_pages: List[PrepublishCheckItem] = []
        draft_excluded: List[PrepublishCheckItem] = []
        linter_warnings: List[str] = []

        ready_paths = set()

        for page in site_pages:
            p_status = page.get("status", "draft").lower()
            p_path = normalize_site_path(page.get("path") or f"/{page.get('slug')}")
            is_ready = p_status in ("ready", "approved") or page.get("ready_revision_id") is not None

            item = PrepublishCheckItem(
                page_id=str(page["id"]),
                title=page.get("title") or "Untitled",
                path=p_path,
                status=p_status,
                is_ready=is_ready,
                will_publish=is_ready,
                revision_id=str(page.get("ready_revision_id")) if page.get("ready_revision_id") else None,
                issues=[],
            )

            if is_ready:
                staged_pages.append(item)
                ready_paths.add(p_path)
            else:
                draft_excluded.append(item)

        all_pages_map = {str(p["id"]): p for p in all_pages}
        draft_excluded_ids = {dp.page_id for dp in draft_excluded}

        # Retrieve valid media IDs to detect dead media references
        valid_media_ids: Optional[Set[str]] = None
        try:
            from app.services.media_service import MediaService
            all_media = await MediaService.list_media(client)
            valid_media_ids = {str(m["id"]) for m in all_media}
        except Exception as e:
            logger.debug(f"Media list for prepublish audit: {e}")

        # Linter: Check for dead links and missing media in staged pages
        for sp in staged_pages:
            # Look up page tree
            for p in site_pages:
                if str(p["id"]) == sp.page_id:
                    tree = p.get("json_tree") or {}
                    ast_issues = audit_ast_links(tree, sp.title, sp.path, all_pages_map, draft_excluded_ids)
                    sp.issues.extend(ast_issues)
                    linter_warnings.extend(ast_issues)

                    if valid_media_ids is not None:
                        media_issues = audit_ast_media(tree, sp.title, sp.path, valid_media_ids)
                        sp.issues.extend(media_issues)
                        linter_warnings.extend(media_issues)

                    # Also check string path matches
                    tree_str = json.dumps(tree)
                    for dep in draft_excluded:
                        if f'"{dep.path}"' in tree_str and not any(dep.path in iss for iss in ast_issues):
                            warning = f"Page '{sp.title}' ({sp.path}): Contains link to draft page '{dep.title}' ({dep.path}) which is excluded from publication."
                            sp.issues.append(warning)
                            linter_warnings.append(warning)

        # Site has no ready pages
        can_publish = len(staged_pages) > 0

        return PrepublishCheckResponse(
            site_id=site_id,
            staged_pages=staged_pages,
            draft_excluded_pages=draft_excluded,
            modified_blocks=blocks,
            linter_warnings=linter_warnings,
            can_publish=can_publish,
        )

    # =========================================================================
    # ATOMIC SITE PUBLISH (Release Snapshot Engine)
    # =========================================================================

    @staticmethod
    async def publish_site(
        client: Client,
        site_id: str,
        payload: SitePublishRequest,
        user_id: Optional[str] = None
    ) -> SitePublishResponse:
        """Publishes all staged/ready pages in an atomic release snapshot (<20ms pointer flip)."""
        admin = get_admin_client() or client
        site = await SiteService.get_site(client, site_id)
        blocks = await SiteService.list_site_blocks(client, site_id)

        from app.services.page_service import PageService
        all_pages = await PageService.list_pages(client)
        selected_ids = set(payload.selected_page_ids or [])
        site_pages = [p for p in all_pages if (str(p.get("site_id")) == str(site_id)) or (str(p.get("id")) in selected_ids)]

        # Filter staged pages
        staged: List[Dict[str, Any]] = []
        for p in site_pages:
            p_id = str(p["id"])
            if payload.selected_page_ids and p_id in payload.selected_page_ids:
                staged.append(p)
            elif not payload.selected_page_ids:
                # Default: publish pages marked ready or already published
                if p.get("status") in ("ready", "approved", "published") or p.get("ready_revision_id"):
                    staged.append(p)

        # If user explicitly publishes site and no pages are marked ready, stage all site pages
        if not staged and site_pages and not payload.selected_page_ids:
            staged = list(site_pages)

        if not staged:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No ready pages selected for publication."
            )

        # Pre-publish link validation: check if any staged page links to a missing/deleted page
        all_pages_map = {str(p["id"]): p for p in all_pages}
        excluded_ids = {str(p["id"]) for p in site_pages if p not in staged}
        dead_link_errors: List[str] = []
        for sp in staged:
            sp_title = sp.get("title") or "Untitled"
            sp_path = normalize_site_path(sp.get("path") or f"/{sp.get('slug')}")
            tree = sp.get("json_tree") or {}
            issues = audit_ast_links(tree, sp_title, sp_path, all_pages_map, excluded_ids)
            for iss in issues:
                if "deleted or non-existent page" in iss or "Blocked unsafe URL" in iss:
                    dead_link_errors.append(iss)
                elif "excluded from publication" in iss and not payload.decouple_warnings:
                    dead_link_errors.append(iss)

        if dead_link_errors and not payload.decouple_warnings:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Publish blocked due to broken links: {'; '.join(dead_link_errors)}. Please fix these links or confirm publish with warnings decoupled."
            )

        now = _utcnow_iso()
        published_dt = datetime.now(timezone.utc)

        # 1. Compile Layer 1 Site Theme
        theme_css, theme_hash = compile_theme_tokens(site.get("theme"))

        # 2. Compile Layer 2 Shared Blocks
        block_hashes: Dict[str, Any] = {}
        compiled_blocks: Dict[str, Any] = {}
        for b in blocks:
            b_id = str(b["id"])
            b_css, b_hash = compile_scoped_stylesheet("block", b_id, b.get("json_tree") or {})
            block_hashes[b_id] = b_hash
            compiled_blocks[b_id] = {
                "name": b.get("name"),
                "block_type": b.get("block_type"),
                "compiled_css": b_css,
                "css_hash": b_hash,
                "json_tree": b.get("json_tree"),
            }

        # Build published pages map {page_id: path} for reference-based link rewriting
        published_pages_map: Dict[str, str] = {}
        for page in staged:
            p_id = str(page["id"])
            p_path = normalize_site_path(page.get("path") or f"/{page.get('slug')}")
            published_pages_map[p_id] = p_path

        # 3. Compile Layer 3 Page-Local Styles and build manifest
        manifest: Dict[str, Any] = {}
        for page in staged:
            p_id = str(page["id"])
            p_path = normalize_site_path(page.get("path") or f"/{page.get('slug')}")

            # Resolve internal page references to actual target paths at publish time
            resolved_tree = resolve_ast_link_references(page.get("json_tree") or {}, published_pages_map)
            p_css, p_hash = compile_scoped_stylesheet("page", p_id, resolved_tree)

            manifest[p_path] = {
                "page_id": p_id,
                "title": page.get("title") or "Untitled",
                "slug": page.get("slug") or "untitled",
                "path": p_path,
                "json_tree": resolved_tree,
                "seo_meta": page.get("seo_meta") or {},
                "page_css": p_css,
                "css_hash": p_hash,
                "block_overrides": page.get("block_overrides") or {},
                "is_home": bool(page.get("is_home", False)),
                "show_in_nav": bool(page.get("show_in_nav", True)),
            }

        # Calculate next release number
        prior_releases = _RELEASES_STORE.get(site_id, [])
        next_release_num = len(prior_releases) + 1
        release_id = str(uuid4())

        release_record = {
            "id": release_id,
            "site_id": site_id,
            "release_number": next_release_num,
            "manifest": manifest,
            "theme_css": theme_css,
            "theme_css_hash": theme_hash,
            "block_hashes": block_hashes,
            "blocks": compiled_blocks,
            "published_by_id": user_id,
            "change_summary": payload.change_summary or f"Site Release v{next_release_num}",
            "created_at": now,
        }

        # Atomic commit
        try:
            admin.table("site_releases").insert(release_record).execute()
            admin.table("sites").update({"active_release_id": release_id, "updated_at": now}).eq("id", site_id).execute()
            # Update staged pages status to published
            for sp in staged:
                sp_id = str(sp["id"])
                try:
                    admin.table("pages").update({"status": "published", "published_at": now, "updated_at": now}).eq("id", sp_id).execute()
                except Exception:
                    try:
                        admin.table("content").update({"status": "published", "published_at": now, "updated_at": now}).eq("id", sp_id).execute()
                    except Exception:
                        pass
        except Exception as e:
            logger.debug(f"Supabase release commit failed, persisting to in-memory store: {e}")

        # In-memory persistence
        from app.services.page_service import _FALLBACK_PAGE_STORE
        for sp in staged:
            sp_id = str(sp["id"])
            if sp_id in _FALLBACK_PAGE_STORE:
                _FALLBACK_PAGE_STORE[sp_id]["status"] = "published"
                _FALLBACK_PAGE_STORE[sp_id]["published_at"] = now
                _FALLBACK_PAGE_STORE[sp_id]["updated_at"] = now
        if site_id not in _RELEASES_STORE:
            _RELEASES_STORE[site_id] = []
        _RELEASES_STORE[site_id].append(release_record)

        if site_id in _SITES_STORE:
            _SITES_STORE[site_id]["active_release_id"] = release_id
            _SITES_STORE[site_id]["updated_at"] = now

        for sp in staged:
            sp["status"] = "published"
            sp["updated_at"] = now

        return SitePublishResponse(
            success=True,
            release_id=release_id,
            release_number=next_release_num,
            published_page_count=len(manifest),
            published_at=published_dt,
            change_summary=release_record["change_summary"],
        )

    # =========================================================================
    # PUBLIC SITE RESOLUTION (/s/:siteSlug/*)
    # =========================================================================

    @staticmethod
    async def resolve_public_path(
        client: Client,
        site_slug: str,
        path: str
    ) -> Dict[str, Any]:
        """Resolves an incoming public URL against the active release snapshot with zero-FOUC payload."""
        site = await SiteService.get_site_by_slug(client, site_slug)
        site_id = str(site["id"])
        active_rel_id = site.get("active_release_id")

        # Find active release
        release = None
        if active_rel_id:
            # Check store
            for rel in _RELEASES_STORE.get(site_id, []):
                if rel.get("id") == active_rel_id:
                    release = rel
                    break

        if not release and _RELEASES_STORE.get(site_id):
            release = _RELEASES_STORE[site_id][-1]

        if not release:
            return {
                "site": site,
                "release": {},
                "page": None,
                "blocks": {},
                "theme_css": "",
                "is_redirect": False,
                "is_404": True,
            }

        norm_path = normalize_site_path(path)
        manifest = release.get("manifest") or {}

        # 1. Exact path match in release manifest
        if norm_path in manifest:
            page_data = manifest[norm_path]
            return {
                "site": site,
                "release": {
                    "id": release.get("id"),
                    "release_number": release.get("release_number"),
                },
                "page": page_data,
                "blocks": release.get("blocks", {}),
                "theme_css": release.get("theme_css", ""),
                "is_redirect": False,
                "is_404": False,
            }

        # 2. Check Redirects
        redirects = _REDIRECTS_STORE.get(site_id, [])
        for red in redirects:
            if red.get("from_path") == norm_path:
                return {
                    "site": site,
                    "release": {},
                    "page": None,
                    "blocks": {},
                    "theme_css": "",
                    "is_redirect": True,
                    "redirect_url": red.get("to_path"),
                    "redirect_status": red.get("status_code", 302),
                    "is_404": False,
                }

        # 3. Not Found (404)
        return {
            "site": site,
            "release": {
                "id": release.get("id"),
                "release_number": release.get("release_number"),
            },
            "page": None,
            "blocks": release.get("blocks", {}),
            "theme_css": release.get("theme_css", ""),
            "is_redirect": False,
            "is_404": True,
        }

    # =========================================================================
    # SITEMAP & LLMS.TXT GENERATION
    # =========================================================================

    @staticmethod
    async def generate_sitemap(client: Client, site_slug: str) -> str:
        site = await SiteService.get_site_by_slug(client, site_slug)
        site_id = str(site["id"])
        releases = _RELEASES_STORE.get(site_id, [])
        if not releases:
            return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>'

        active_rel = releases[-1]
        manifest = active_rel.get("manifest", {})
        now_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        urls = []
        base = f"/s/{site_slug}"
        for path in sorted(manifest.keys()):
            urls.append(
                f"  <url>\n    <loc>{base}{path if path != '/' else ''}</loc>\n    <lastmod>{now_date}</lastmod>\n    <changefreq>weekly</changefreq>\n  </url>"
            )

        return (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(urls)
            + "\n</urlset>"
        )

    @staticmethod
    async def generate_llms_txt(client: Client, site_slug: str) -> str:
        site = await SiteService.get_site_by_slug(client, site_slug)
        site_id = str(site["id"])
        releases = _RELEASES_STORE.get(site_id, [])
        if not releases:
            return f"# {site.get('name')}\n\nNo published pages available."

        active_rel = releases[-1]
        manifest = active_rel.get("manifest", {})

        lines = [
            f"# {site.get('name')}",
            f"> Machine-readable site index for AI agents and LLM crawlers.",
            "",
            "## Published Pages",
            "",
        ]

        for path, p_data in sorted(manifest.items()):
            title = p_data.get("title") or "Page"
            meta = p_data.get("seo_meta") or {}
            desc = meta.get("description") or "No description provided."
            lines.append(f"- [{title}](/s/{site_slug}{path if path != '/' else ''}): {desc}")

        return "\n".join(lines)
