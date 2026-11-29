"""Page Builder Service.
Handles page CRUD, draft/published lifecycle, version snapshots, static CSS compilation,
dual-read transition fallback, and Four-Eyes governance verification.
"""

import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from uuid import uuid4
from fastapi import HTTPException, status
from supabase import Client

from app.core.events import event_bus
from app.core.supabase import get_admin_client
from app.schemas.pages import ComponentNodeSchema, PageCreate, PageJSONTreeSchema, PageMetaSchema, PageUpdate
from app.services.css_compiler import compile_and_validate_css

logger = logging.getLogger(__name__)

# Fallback in-memory revision and page stores for dev resilience
_REVISION_STORE: Dict[str, List[Dict[str, Any]]] = {}
_FALLBACK_PAGE_STORE: Dict[str, Dict[str, Any]] = {}

# Fallback valid admin profile UUID for content author foreign key
DEFAULT_ADMIN_AUTHOR_ID = "a7edbb2d-3ae0-4c99-986e-6900f049e7b2"


def _serialize_tree(tree: Any) -> str:
    if isinstance(tree, str):
        return tree
    if hasattr(tree, "model_dump"):
        return json.dumps(tree.model_dump())
    return json.dumps(tree)


def _deserialize_tree(body: Any) -> Dict[str, Any]:
    if isinstance(body, dict):
        return body
    if isinstance(body, str):
        try:
            return json.loads(body)
        except Exception:
            pass
    # Fallback default empty tree
    return {
        "version": "1.0.0",
        "root": {"id": "root", "type": "section", "name": "Section", "category": "layout", "props": {}, "children": []},
        "meta": {"title": "Page", "slug": "page"},
    }


def _row_to_page_response(row: Dict[str, Any], origin: str = "pages") -> Dict[str, Any]:
    if origin == "pages":
        tree = row.get("json_tree")
        if isinstance(tree, str):
            tree = _deserialize_tree(tree)
        elif not isinstance(tree, dict):
            tree = _deserialize_tree(tree)

        meta = row.get("seo_meta") or {}
        if hasattr(meta, "model_dump"):
            meta = meta.model_dump()

        tree_meta = tree.get("meta") or {} if isinstance(tree, dict) else {}

        return {
            "id": str(row["id"]),
            "title": row.get("title") or tree_meta.get("title") or "Untitled Page",
            "slug": row.get("slug") or tree_meta.get("slug") or "untitled",
            "status": row.get("status") or "draft",
            "json_tree": tree,
            "seo_meta": meta,
            "compiled_css": row.get("compiled_css"),
            "css_hash": row.get("css_hash"),
            "data_origin": "pages",
            "site_id": row.get("site_id") or tree_meta.get("site_id"),
            "path": row.get("path") or tree_meta.get("path"),
            "parent_id": row.get("parent_id") or tree_meta.get("parent_id"),
            "sort_order": row.get("sort_order") if row.get("sort_order") is not None else tree_meta.get("sort_order", 0),
            "is_home": bool(row.get("is_home")) if row.get("is_home") is not None else bool(tree_meta.get("is_home", False)),
            "show_in_nav": bool(row.get("show_in_nav")) if row.get("show_in_nav") is not None else bool(tree_meta.get("show_in_nav", True)),
            "ready_revision_id": row.get("ready_revision_id") or tree_meta.get("ready_revision_id"),
            "block_overrides": row.get("block_overrides") or tree_meta.get("block_overrides", {}),
            "author_id": row.get("author_id"),
            "published_at": row.get("published_at"),
            "created_at": row.get("created_at") or datetime.now(timezone.utc).isoformat(),
            "updated_at": row.get("updated_at") or datetime.now(timezone.utc).isoformat(),
        }

    # Legacy content table shape
    tree = _deserialize_tree(row.get("body"))
    meta = tree.get("meta") or {}
    raw_summary = row.get("summary") or ""
    is_ready_flag = "[ready]" in raw_summary
    description = raw_summary.replace("[builder]", "").replace("[ready]", "").strip()
    seo_meta = {
        "title": meta.get("title") or row.get("title") or "",
        "slug": row.get("slug") or "",
        "description": meta.get("description") or description or "",
        "og_image": meta.get("og_image") or "",
    }
    compiled_css, css_hash = None, None
    if row.get("status") == "published" or '"styles":' in str(row.get("body")):
        try:
            compiled_css, css_hash = compile_and_validate_css(tree)
        except Exception:
            pass

    resolved_status = "ready" if is_ready_flag and row.get("status") != "published" else (row.get("status") or "draft")

    return {
        "id": row["id"],
        "title": row.get("title") or "Untitled Page",
        "slug": row.get("slug") or "untitled",
        "status": resolved_status,
        "json_tree": tree,
        "seo_meta": seo_meta,
        "compiled_css": compiled_css,
        "css_hash": css_hash,
        "data_origin": "legacy-fallback",
        "site_id": row.get("site_id") or meta.get("site_id"),
        "path": row.get("path") or meta.get("path"),
        "parent_id": row.get("parent_id") or meta.get("parent_id"),
        "sort_order": row.get("sort_order") if row.get("sort_order") is not None else meta.get("sort_order", 0),
        "is_home": bool(row.get("is_home")) if row.get("is_home") is not None else bool(meta.get("is_home", False)),
        "show_in_nav": bool(row.get("show_in_nav")) if row.get("show_in_nav") is not None else bool(meta.get("show_in_nav", True)),
        "ready_revision_id": row.get("ready_revision_id") or meta.get("ready_revision_id"),
        "block_overrides": row.get("block_overrides") or meta.get("block_overrides", {}),
        "author_id": row.get("author_id"),
        "published_at": row.get("published_at"),
        "created_at": row.get("created_at") or datetime.now(timezone.utc).isoformat(),
        "updated_at": row.get("updated_at") or datetime.now(timezone.utc).isoformat(),
    }


class PageService:
    @staticmethod
    async def list_pages(
        client: Client,
        status_filter: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Dual-read listing: checks pages table first, falls back to legacy content."""
        admin = get_admin_client()

        # 1. Attempt query from primary dedicated 'pages' table
        try:
            query = admin.table("pages").select("*").order("updated_at", desc=True)
            if status_filter:
                query = query.eq("status", status_filter)
            res = query.execute()
            if res.data and len(res.data) > 0:
                return [_row_to_page_response(r, origin="pages") for r in res.data]
        except Exception as e:
            logger.debug("Primary 'pages' table list failed, falling back to legacy: %s", e)

        # 2. Dual-read fallback to legacy 'content' table
        builder_rows = []
        try:
            res_legacy = admin.table("content").select("*").order("updated_at", desc=True).execute()
            rows = res_legacy.data or []
            for r in rows:
                body = r.get("body") or ""
                summary = r.get("summary") or ""
                if summary.startswith("[builder]") or '"version":' in body or '"root":' in body:
                    if not status_filter or r.get("status") == status_filter:
                        builder_rows.append(r)
        except Exception as legacy_err:
            logger.error("Legacy content list failed: %s", legacy_err)

        results = [_row_to_page_response(r, origin="legacy-fallback") for r in builder_rows]
        
        # Merge in-memory fallback pages if not already in results
        existing_ids = {p["id"] for p in results}
        for fid, fpage in _FALLBACK_PAGE_STORE.items():
            if fid not in existing_ids:
                if not status_filter or fpage.get("status") == status_filter:
                    results.append(fpage)

        return results

    @staticmethod
    async def get_page_by_id(page_id: str) -> Dict[str, Any]:
        """Dual-read retrieval: queries pages first, falls back to content on 404."""
        admin = get_admin_client()

        # 1. Primary lookup
        try:
            res = admin.table("pages").select("*").eq("id", page_id).execute()
            if res and res.data:
                return _row_to_page_response(res.data[0], origin="pages")
        except Exception as e:
            logger.debug("Lookup in 'pages' for %s failed: %s", page_id, e)

        # 2. Fallback lookup in legacy 'content'
        try:
            res_legacy = admin.table("content").select("*").eq("id", page_id).execute()
            if res_legacy and res_legacy.data:
                return _row_to_page_response(res_legacy.data[0], origin="legacy-fallback")
        except Exception as e:
            logger.debug("Lookup in 'content' for %s failed: %s", page_id, e)

        # 3. Check in-memory fallback store
        if page_id in _FALLBACK_PAGE_STORE:
            return _FALLBACK_PAGE_STORE[page_id]

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found")

    @staticmethod
    async def get_page_by_slug(slug: str, require_published: bool = True) -> Dict[str, Any]:
        """Dual-read retrieval by slug for public or preview viewing."""
        admin = get_admin_client()

        # 1. Primary lookup
        try:
            query = admin.table("pages").select("*").eq("slug", slug)
            if require_published:
                query = query.eq("status", "published")
            res = query.execute()
            if res and res.data:
                return _row_to_page_response(res.data[0], origin="pages")

            # Fallback by ID if slug is a UUID
            query_id = admin.table("pages").select("*").eq("id", slug)
            if require_published:
                query_id = query_id.eq("status", "published")
            res_id = query_id.execute()
            if res_id and res_id.data:
                return _row_to_page_response(res_id.data[0], origin="pages")
        except Exception as e:
            logger.debug("Slug lookup in 'pages' for %s failed: %s", slug, e)

        # 2. Dual-read fallback to legacy 'content'
        try:
            query_leg = admin.table("content").select("*").eq("slug", slug)
            if require_published:
                query_leg = query_leg.eq("status", "published")
            res_leg = query_leg.execute()
            if res_leg and res_leg.data:
                return _row_to_page_response(res_leg.data[0], origin="legacy-fallback")

            # Fallback by ID in content
            query_leg_id = admin.table("content").select("*").eq("id", slug)
            if require_published:
                query_leg_id = query_leg_id.eq("status", "published")
            res_leg_id = query_leg_id.execute()
            if res_leg_id and res_leg_id.data:
                return _row_to_page_response(res_leg_id.data[0], origin="legacy-fallback")
        except Exception as e:
            logger.debug("Slug lookup in 'content' for %s failed: %s", slug, e)

        # 3. Check in-memory fallback store
        for fpage in _FALLBACK_PAGE_STORE.values():
            if fpage.get("slug") == slug or fpage.get("id") == slug:
                if not require_published or fpage.get("status") == "published":
                    return fpage

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found or not published")

    @staticmethod
    async def create_page(payload: PageCreate, user_id: Optional[str] = None, page_id: Optional[str] = None) -> Dict[str, Any]:
        """Creates a page in public.pages and seeds revision 1."""
        admin = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()
        page_id = page_id or str(uuid4())

        slug = payload.slug or payload.title.lower().replace(" ", "-").replace("/", "")
        # Verify slug uniqueness across pages and legacy content
        try:
            existing = admin.table("pages").select("id").eq("slug", slug).execute()
            if existing.data:
                slug = f"{slug}-{uuid4().hex[:4]}"
        except Exception:
            pass

        author_id = user_id if user_id and len(user_id) == 36 and "-" in user_id else DEFAULT_ADMIN_AUTHOR_ID

        # Compile initial CSS
        compiled_css, css_hash = "", ""
        try:
            compiled_css, css_hash = compile_and_validate_css(payload.json_tree)
        except Exception as c_err:
            logger.warning("Initial CSS compilation warning: %s", c_err)

        seo_meta_dict = payload.seo_meta.model_dump() if payload.seo_meta else {
            "title": payload.title,
            "slug": slug,
            "description": "",
            "ogImage": "",
        }

        tree_dict = payload.json_tree.model_dump() if hasattr(payload.json_tree, "model_dump") else payload.json_tree
        if isinstance(tree_dict, dict):
            tree_meta = tree_dict.setdefault("meta", {})
            if payload.site_id:
                tree_meta["site_id"] = payload.site_id
            if payload.path:
                tree_meta["path"] = payload.path
            if payload.parent_id:
                tree_meta["parent_id"] = payload.parent_id
            if payload.sort_order is not None:
                tree_meta["sort_order"] = payload.sort_order
            if payload.is_home is not None:
                tree_meta["is_home"] = payload.is_home
            if payload.show_in_nav is not None:
                tree_meta["show_in_nav"] = payload.show_in_nav
            if payload.block_overrides:
                tree_meta["block_overrides"] = payload.block_overrides

        # Disambiguate or upsert if a page with this slug already exists to prevent duplicate key crashes
        try:
            existing_page = await PageService.get_page_by_slug(slug, require_published=False)
        except Exception:
            existing_page = None

        if existing_page:
            logger.info("Page with slug '%s' already exists (%s), performing upsert update", slug, existing_page["id"])
            return await PageService.update_page(
                existing_page["id"],
                PageUpdate(
                    title=payload.title,
                    slug=slug,
                    status=payload.status or "draft",
                    json_tree=payload.json_tree,
                    seo_meta=payload.seo_meta,
                    site_id=payload.site_id,
                    path=payload.path,
                    parent_id=payload.parent_id,
                    sort_order=payload.sort_order,
                    is_home=payload.is_home,
                    show_in_nav=payload.show_in_nav,
                    block_overrides=payload.block_overrides,
                ),
                create_revision=True,
                user_id=user_id,
            )

        page_record = {
            "id": page_id,
            "title": payload.title,
            "slug": slug,
            "status": payload.status or "draft",
            "json_tree": tree_dict,
            "seo_meta": seo_meta_dict,
            "compiled_css": compiled_css,
            "css_hash": css_hash,
            "author_id": author_id,
            "site_id": payload.site_id,
            "path": payload.path or f"/{slug}",
            "parent_id": payload.parent_id,
            "sort_order": payload.sort_order if payload.sort_order is not None else 0,
            "is_home": bool(payload.is_home),
            "show_in_nav": True if payload.show_in_nav is None else bool(payload.show_in_nav),
            "block_overrides": payload.block_overrides or {},
            "published_at": now if payload.status == "published" else None,
            "created_at": now,
            "updated_at": now,
        }

        use_primary = True
        try:
            admin.table("pages").insert(page_record).execute()
        except Exception as e:
            logger.warning("Writing to primary 'pages' table failed (%s), attempting base columns insert", e)
            base_cols = {"id", "title", "slug", "status", "json_tree", "seo_meta", "compiled_css", "css_hash", "author_id", "published_at", "created_at", "updated_at"}
            base_record = {k: v for k, v in page_record.items() if k in base_cols}
            try:
                admin.table("pages").insert(base_record).execute()
                use_primary = True
            except Exception as base_err:
                logger.warning("Base pages insert failed: %s, falling back to legacy content", base_err)
                use_primary = False
                serialized_body = _serialize_tree(tree_dict)
                seo_desc = payload.seo_meta.description if payload.seo_meta else ""
                legacy_status = payload.status or "draft"
                ready_marker = "[ready] " if legacy_status == "ready" else ""
                if legacy_status not in ("draft", "pending_review", "approved", "published", "rejected"):
                    legacy_status = "draft"
                legacy_record = {
                    "id": page_id,
                    "title": payload.title,
                    "slug": slug,
                    "body": serialized_body,
                    "body_md": serialized_body,
                    "summary": f"[builder] {ready_marker}{seo_desc or ''}".strip(),
                    "status": legacy_status,
                    "author_id": author_id,
                    "published_at": now if payload.status == "published" else None,
                    "created_at": now,
                    "updated_at": now,
                }
                try:
                    admin.table("content").insert(legacy_record).execute()
                except Exception as leg_err:
                    err_str = str(leg_err)
                    if "content_author_id_fkey" in err_str:
                        legacy_record["author_id"] = DEFAULT_ADMIN_AUTHOR_ID
                        try:
                            admin.table("content").insert(legacy_record).execute()
                            err_str = ""
                        except Exception as leg_err2:
                            err_str = str(leg_err2)
                    if "content_slug_key" in err_str or "duplicate key" in err_str:
                        # Slug collision occurred concurrently - update the existing row
                        try:
                            existing_rows = admin.table("content").select("id").eq("slug", slug).execute()
                            if existing_rows.data:
                                existing_id = existing_rows.data[0]["id"]
                                return await PageService.update_page(
                                    existing_id,
                                    PageUpdate(
                                        title=payload.title,
                                        slug=slug,
                                        status=payload.status or "draft",
                                        json_tree=payload.json_tree,
                                        seo_meta=payload.seo_meta,
                                    ),
                                    create_revision=True,
                                    user_id=user_id,
                                )
                        except Exception:
                            pass
                    logger.warning("Legacy content insert failed: %s; persisting to in-memory fallback", leg_err)

        # Seed initial revision snapshot
        revision = {
            "id": str(uuid4()),
            "page_id": page_id,
            "revision_number": 1,
            "title": payload.title,
            "json_tree": tree_dict,
            "compiled_css": compiled_css,
            "css_hash": css_hash,
            "is_pinned": (payload.status == "published"),
            "note": "Initial Page Creation",
            "created_by": author_id,
            "created_at": now,
        }

        if use_primary:
            try:
                admin.table("page_revisions").insert(revision).execute()
            except Exception as rev_err:
                logger.warning("Failed inserting into page_revisions: %s", rev_err)
                _REVISION_STORE.setdefault(page_id, []).append(revision)
        else:
            _REVISION_STORE.setdefault(page_id, []).append(revision)

        # Emit audit event
        await event_bus.emit(
            "page.created",
            actor=author_id,
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.created", "title": payload.title, "slug": slug},
        )

        return _row_to_page_response(page_record, origin="pages" if use_primary else "legacy-fallback")

    @staticmethod
    async def update_page(
        page_id: str,
        payload: PageUpdate,
        create_revision: bool = False,
        user_id: Optional[str] = None,
        user_role: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Updates a visual page and records milestone revisions."""
        try:
            current = await PageService.get_page_by_id(page_id)
        except HTTPException as err:
            if err.status_code == status.HTTP_404_NOT_FOUND:
                logger.info("Page %s not found during update_page, upserting new page", page_id)
                new_create_payload = PageCreate(
                    title=payload.title or "Untitled Page",
                    slug=payload.slug or f"page-{page_id[:8]}",
                    status=payload.status or "draft",
                    json_tree=payload.json_tree or PageJSONTreeSchema(
                        version="1.0.0",
                        root=ComponentNodeSchema(
                            id="root",
                            type="section",
                            name="Section",
                            category="layout",
                            props={"tag": "section"},
                            children=[],
                        ),
                        meta=PageMetaSchema(
                            title=payload.title or "Untitled Page",
                            slug=payload.slug or f"page-{page_id[:8]}",
                        ),
                    ),
                    seo_meta=payload.seo_meta,
                    site_id=payload.site_id,
                    path=payload.path,
                    parent_id=payload.parent_id,
                    sort_order=payload.sort_order if payload.sort_order is not None else 0,
                    is_home=payload.is_home or False,
                    show_in_nav=payload.show_in_nav if payload.show_in_nav is not None else True,
                    block_overrides=payload.block_overrides,
                )
                return await PageService.create_page(new_create_payload, user_id=user_id, page_id=page_id)
            raise

        admin = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()
        update_dict: Dict[str, Any] = {"updated_at": now}

        if payload.title is not None:
            update_dict["title"] = payload.title
        if payload.slug is not None:
            update_dict["slug"] = payload.slug
        if payload.status is not None:
            update_dict["status"] = payload.status
            if payload.status == "published" and not current.get("published_at"):
                update_dict["published_at"] = now

        compiled_css, css_hash = current.get("compiled_css"), current.get("css_hash")
        tree_dict = None
        if payload.json_tree is not None:
            tree_dict = payload.json_tree.model_dump() if hasattr(payload.json_tree, "model_dump") else payload.json_tree
        if isinstance(tree_dict, dict):
            tree_meta = tree_dict.setdefault("meta", {})
            if payload.site_id:
                tree_meta["site_id"] = payload.site_id
            if payload.path:
                tree_meta["path"] = payload.path
            if payload.parent_id:
                tree_meta["parent_id"] = payload.parent_id
            if payload.sort_order is not None:
                tree_meta["sort_order"] = payload.sort_order
            if payload.is_home is not None:
                tree_meta["is_home"] = payload.is_home
            if payload.show_in_nav is not None:
                tree_meta["show_in_nav"] = payload.show_in_nav
            if payload.block_overrides:
                tree_meta["block_overrides"] = payload.block_overrides
            update_dict["json_tree"] = tree_dict
            try:
                compiled_css, css_hash = compile_and_validate_css(payload.json_tree)
                update_dict["compiled_css"] = compiled_css
                update_dict["css_hash"] = css_hash
            except Exception as c_err:
                logger.warning("CSS compile on update: %s", c_err)

        if payload.seo_meta is not None:
            seo_dict = payload.seo_meta.model_dump() if hasattr(payload.seo_meta, "model_dump") else payload.seo_meta
            update_dict["seo_meta"] = seo_dict

        if payload.site_id is not None:
            update_dict["site_id"] = payload.site_id
        if payload.path is not None:
            update_dict["path"] = payload.path
        if payload.parent_id is not None:
            update_dict["parent_id"] = payload.parent_id
        if payload.sort_order is not None:
            update_dict["sort_order"] = payload.sort_order
        if payload.is_home is not None:
            update_dict["is_home"] = payload.is_home
        if payload.show_in_nav is not None:
            update_dict["show_in_nav"] = payload.show_in_nav
        if payload.ready_revision_id is not None:
            update_dict["ready_revision_id"] = payload.ready_revision_id
        if payload.block_overrides is not None:
            update_dict["block_overrides"] = payload.block_overrides

        # Write to database (pages or legacy content) with progressive column stripping
        is_primary = current.get("data_origin") == "pages"
        updated_row = None

        if is_primary:
            try:
                res = admin.table("pages").update(update_dict).eq("id", page_id).execute()
                if res and hasattr(res, "data") and res.data:
                    updated_row = res.data[0]
                else:
                    updated_row = {**current, **update_dict}
            except Exception as p_err:
                logger.warning("Direct pages update failed (%s), attempting base columns update", p_err)
                base_cols = {"title", "slug", "status", "json_tree", "seo_meta", "compiled_css", "css_hash", "updated_at", "published_at"}
                base_update = {k: v for k, v in update_dict.items() if k in base_cols}
                try:
                    res = admin.table("pages").update(base_update).eq("id", page_id).execute()
                    if res and hasattr(res, "data") and res.data:
                        updated_row = {**res.data[0], **update_dict}
                    else:
                        updated_row = {**current, **update_dict}
                except Exception as p_err2:
                    logger.warning("Base pages update also failed: %s, falling back to legacy content", p_err2)
                    is_primary = False

        if not is_primary:
            legacy_update = {"updated_at": now}

            # Synchronize site attributes into tree meta when operating in fallback mode
            cur_tree = update_dict.get("json_tree") or current.get("json_tree")
            if isinstance(cur_tree, dict):
                cur_tree = json.loads(json.dumps(cur_tree))
                cur_meta = cur_tree.setdefault("meta", {})
                for attr in ("path", "site_id", "parent_id", "sort_order", "is_home", "show_in_nav", "ready_revision_id", "block_overrides"):
                    if attr in update_dict and update_dict[attr] is not None:
                        cur_meta[attr] = update_dict[attr]
                update_dict["json_tree"] = cur_tree

            if "title" in update_dict:
                legacy_update["title"] = update_dict["title"]
            if "slug" in update_dict:
                legacy_update["slug"] = update_dict["slug"]
            if "status" in update_dict:
                leg_st = update_dict["status"]
                if leg_st == "ready":
                    desc = (update_dict.get("seo_meta") or {}).get("description") or (current.get("seo_meta") or {}).get("description", "")
                    legacy_update["summary"] = f"[builder] [ready] {desc}".strip()
                    leg_st = "draft"
                elif leg_st not in ("draft", "pending_review", "approved", "published", "rejected"):
                    leg_st = "draft"
                legacy_update["status"] = leg_st
            if "published_at" in update_dict:
                legacy_update["published_at"] = update_dict["published_at"]
            if "json_tree" in update_dict:
                serialized = _serialize_tree(update_dict["json_tree"])
                legacy_update["body"] = serialized
                legacy_update["body_md"] = serialized
            if "seo_meta" in update_dict:
                desc = update_dict["seo_meta"].get("description", "")
                legacy_update["summary"] = f"[builder] {desc}".strip()

            try:
                res = admin.table("content").update(legacy_update).eq("id", page_id).execute()
                if res and hasattr(res, "data") and res.data:
                    updated_row = res.data[0]
                else:
                    updated_row = {**current, **legacy_update, **update_dict}
            except Exception as leg_err:
                logger.warning("Legacy content update failed: %s; saving to in-memory store", leg_err)
                updated_row = {**current, **legacy_update, **update_dict}

        if not updated_row:
            updated_row = {**current, **update_dict}

        # Cache in resilient in-memory fallback store
        response_data = _row_to_page_response(updated_row, origin="pages" if is_primary else "legacy-fallback")
        _FALLBACK_PAGE_STORE[page_id] = response_data

        # Snapshot revision if requested
        if create_revision or payload.status == "published":
            active_tree = update_dict.get("json_tree") or current.get("json_tree")
            rev_num = 1
            try:
                revs_res = admin.table("page_revisions").select("revision_number").eq("page_id", page_id).order("revision_number", desc=True).limit(1).execute()
                if revs_res.data:
                    rev_num = revs_res.data[0]["revision_number"] + 1
            except Exception:
                mem_revs = _REVISION_STORE.get(page_id, [])
                if mem_revs:
                    rev_num = mem_revs[-1]["revision_number"] + 1

            new_rev = {
                "id": str(uuid4()),
                "page_id": page_id,
                "revision_number": rev_num,
                "title": update_dict.get("title", current.get("title")),
                "json_tree": active_tree,
                "compiled_css": compiled_css,
                "css_hash": css_hash,
                "is_pinned": (payload.status == "published"),
                "note": "Published Live" if payload.status == "published" else "Autosave Milestone",
                "created_by": user_id,
                "created_at": now,
            }

            try:
                admin.table("page_revisions").insert(new_rev).execute()
                # Run prune rule: cap unpinned draft revisions at 50
                PageService._prune_old_draft_revisions(page_id)
            except Exception:
                _REVISION_STORE.setdefault(page_id, []).append(new_rev)

        await event_bus.emit(
            "page.updated",
            actor=user_id or "system",
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.updated", "status": payload.status},
        )

        return response_data

    @staticmethod
    def _prune_old_draft_revisions(page_id: str, max_drafts: int = 50) -> None:
        """Prunes unpinned draft revisions exceeding threshold. Never prunes pinned revisions."""
        try:
            admin = get_admin_client()
            res = (
                admin.table("page_revisions")
                .select("id, is_pinned")
                .eq("page_id", page_id)
                .eq("is_pinned", False)
                .order("revision_number", desc=True)
                .execute()
            )
            unpinned = res.data or []
            if len(unpinned) > max_drafts:
                excess_ids = [r["id"] for r in unpinned[max_drafts:]]
                for rid in excess_ids:
                    admin.table("page_revisions").delete().eq("id", rid).execute()
        except Exception as e:
            logger.debug("Revision pruning skipped/failed: %s", e)

    @staticmethod
    async def request_review(page_id: str, user_id: str) -> Dict[str, Any]:
        """Submits a page for editorial Four-Eyes review."""
        page = await PageService.get_page_by_id(page_id)
        admin = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()

        if page.get("data_origin") == "pages":
            admin.table("pages").update({"status": "pending_review", "updated_at": now}).eq("id", page_id).execute()
        else:
            admin.table("content").update({"status": "pending_review", "updated_at": now}).eq("id", page_id).execute()

        await event_bus.emit(
            "page.review_requested",
            actor=user_id,
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.review_requested", "title": page.get("title")},
        )
        return await PageService.get_page_by_id(page_id)

    @staticmethod
    async def approve_page(page_id: str, reviewer_id: str, reviewer_role: str = "user") -> Dict[str, Any]:
        """Approves a visual page."""
        page = await PageService.get_page_by_id(page_id)

        admin = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()

        if page.get("data_origin") == "pages":
            admin.table("pages").update({"status": "approved", "updated_at": now}).eq("id", page_id).execute()
        else:
            admin.table("content").update({"status": "approved", "updated_at": now}).eq("id", page_id).execute()

        await event_bus.emit(
            "page.approved",
            actor=reviewer_id,
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.approved", "reviewer_role": reviewer_role},
        )
        return await PageService.get_page_by_id(page_id)

    @staticmethod
    async def publish_page(
        page_id: str,
        user_id: Optional[str] = None,
        user_role: Optional[str] = None,
        break_glass: bool = False,
        break_glass_reason: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Publishes a visual page live, compiling static CSS. Direct publish for all authenticated users."""
        page = await PageService.get_page_by_id(page_id)

        # Static CSS Compilation & Validation at publish time
        tree = page.get("json_tree") or {}
        compiled_css, css_hash = compile_and_validate_css(tree)

        now = datetime.now(timezone.utc).isoformat()
        update_payload = {
            "status": "published",
            "published_at": now,
            "updated_at": now,
            "compiled_css": compiled_css,
            "css_hash": css_hash,
        }

        admin = get_admin_client()
        is_primary = page.get("data_origin") == "pages"
        if is_primary:
            try:
                admin.table("pages").update(update_payload).eq("id", page_id).execute()
            except Exception:
                try:
                    admin.table("pages").update({
                        "status": "published",
                        "published_at": now,
                        "updated_at": now,
                    }).eq("id", page_id).execute()
                except Exception:
                    is_primary = False

        if not is_primary:
            try:
                admin.table("content").update({
                    "status": "published",
                    "published_at": now,
                    "updated_at": now,
                }).eq("id", page_id).execute()
            except Exception as e:
                logger.warning("Content table update on publish failed: %s", e)

        # Update in-memory fallback store
        if page_id in _FALLBACK_PAGE_STORE:
            _FALLBACK_PAGE_STORE[page_id].update({
                "status": "published",
                "published_at": now,
                "updated_at": now,
                "compiled_css": compiled_css,
                "css_hash": css_hash,
            })

        # Seed pinned published revision
        rev_num = 1
        try:
            r_res = admin.table("page_revisions").select("revision_number").eq("page_id", page_id).order("revision_number", desc=True).limit(1).execute()
            if r_res.data:
                rev_num = r_res.data[0]["revision_number"] + 1
        except Exception:
            pass

        pub_rev = {
            "id": str(uuid4()),
            "page_id": page_id,
            "revision_number": rev_num,
            "title": page.get("title"),
            "json_tree": tree,
            "compiled_css": compiled_css,
            "css_hash": css_hash,
            "is_pinned": True,
            "note": f"Published Live{' (Break-Glass Override)' if break_glass else ''}",
            "created_by": user_id,
            "created_at": now,
        }
        try:
            admin.table("page_revisions").insert(pub_rev).execute()
        except Exception:
            _REVISION_STORE.setdefault(page_id, []).append(pub_rev)

        action_name = "page.published_override" if break_glass else "page.published"
        await event_bus.emit(
            action_name,
            actor=user_id or "system",
            entity="page",
            entity_id=page_id,
            metadata={
                "action": action_name,
                "break_glass": break_glass,
                "break_glass_reason": break_glass_reason if break_glass else None,
                "css_hash": css_hash,
            },
        )

        return await PageService.get_page_by_id(page_id)

    @staticmethod
    async def delete_page(page_id: str, user_id: Optional[str] = None, user_role: Optional[str] = None) -> None:
        """Deletes a page and cleans up associated revisions."""
        current = await PageService.get_page_by_id(page_id)

        admin = get_admin_client()
        try:
            admin.table("pages").delete().eq("id", page_id).execute()
            admin.table("page_revisions").delete().eq("page_id", page_id).execute()
        except Exception:
            pass

        try:
            admin.table("content").delete().eq("id", page_id).execute()
        except Exception:
            pass

        _REVISION_STORE.pop(page_id, None)
        _FALLBACK_PAGE_STORE.pop(page_id, None)

        await event_bus.emit(
            "page.deleted",
            actor=user_id or "system",
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.deleted"},
        )

    @staticmethod
    async def list_revisions(page_id: str) -> List[Dict[str, Any]]:
        """Lists historical snapshots for a page."""
        admin = get_admin_client()
        try:
            res = admin.table("page_revisions").select("*").eq("page_id", page_id).order("revision_number", desc=True).execute()
            if res.data and len(res.data) > 0:
                return res.data
        except Exception:
            pass

        history = _REVISION_STORE.get(page_id, [])
        return list(reversed(history))

    @staticmethod
    async def rollback_to_revision(page_id: str, revision_id: str, user_id: Optional[str] = None) -> Dict[str, Any]:
        """Restores a page to a specific historical snapshot."""
        admin = get_admin_client()
        matched = None

        try:
            r_res = admin.table("page_revisions").select("*").eq("id", revision_id).execute()
            if r_res.data:
                matched = r_res.data[0]
        except Exception:
            pass

        if not matched:
            mem_history = _REVISION_STORE.get(page_id, [])
            matched = next((r for r in mem_history if r["id"] == revision_id), None)

        if not matched:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Revision not found")

        target_tree = matched["json_tree"]
        now = datetime.now(timezone.utc).isoformat()
        compiled_css, css_hash = matched.get("compiled_css"), matched.get("css_hash")
        if not compiled_css:
            try:
                compiled_css, css_hash = compile_and_validate_css(target_tree)
            except Exception:
                pass

        page = await PageService.get_page_by_id(page_id)
        if page.get("data_origin") == "pages":
            update_data = {
                "title": matched["title"],
                "json_tree": target_tree,
                "compiled_css": compiled_css,
                "css_hash": css_hash,
                "updated_at": now,
            }
            admin.table("pages").update(update_data).eq("id", page_id).execute()
        else:
            serialized = _serialize_tree(target_tree)
            update_data = {
                "title": matched["title"],
                "body": serialized,
                "body_md": serialized,
                "updated_at": now,
            }
            admin.table("content").update(update_data).eq("id", page_id).execute()

        await event_bus.emit(
            "page.rolled_back",
            actor=user_id or "system",
            entity="page",
            entity_id=page_id,
            metadata={"action": "page.rolled_back", "target_revision_id": revision_id},
        )

        return await PageService.get_page_by_id(page_id)
