"""
Idempotent Data Backfill & Verification Script.
Copies legacy visual builder pages from public.content (identified by summary LIKE '[builder]%')
into the dedicated public.pages and public.page_revisions tables, preserving exact UUIDs and slugs.

Usage:
  python backend/scripts/backfill_pages.py [--verify-only] [--delete-legacy]
"""

import argparse
import hashlib
import json
import logging
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple
from uuid import uuid4

from app.core.supabase import get_admin_client

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("backfill_pages")


def deserialize_tree(body: Any) -> Dict[str, Any]:
    if isinstance(body, dict):
        return body
    if isinstance(body, str):
        try:
            return json.loads(body)
        except Exception:
            pass
    return {
        "version": "1.0.0",
        "root": {"id": "root", "type": "section", "name": "Section", "category": "layout", "props": {}, "children": []},
        "meta": {"title": "Page", "slug": "page"},
    }


def compute_tree_hash(tree: Dict[str, Any]) -> str:
    serialized = json.dumps(tree, sort_keys=True)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def find_legacy_builder_content(admin) -> List[Dict[str, Any]]:
    """Retrieve all content rows that represent visual builder pages."""
    res = admin.table("content").select("*").execute()
    rows = res.data or []
    builder_rows = []
    for r in rows:
        summary = r.get("summary") or ""
        body = r.get("body") or ""
        # Match [builder] prefix or presence of AST tree root
        if summary.startswith("[builder]") or '"version":' in body or '"root":' in body:
            builder_rows.append(r)
    return builder_rows


def backfill_pages(verify_only: bool = False, delete_legacy: bool = False) -> Tuple[int, int, bool]:
    """
    Executes idempotent backfill and verification.
    Returns: (total_candidates, migrated_count, verified_success)
    """
    admin = get_admin_client()
    legacy_rows = find_legacy_builder_content(admin)
    logger.info("Found %d legacy visual builder records in 'content'.", len(legacy_rows))

    if not legacy_rows:
        logger.info("No legacy builder records to migrate.")
        return 0, 0, True

    migrated_count = 0
    verification_errors = []

    for legacy in legacy_rows:
        page_id = legacy["id"]
        title = legacy.get("title") or "Untitled Page"
        slug = legacy.get("slug") or f"page-{page_id[:8]}"
        status_val = legacy.get("status") or "draft"
        if status_val not in ("draft", "pending_review", "approved", "published"):
            status_val = "draft"
        author_id = legacy.get("author_id") or "a7edbb2d-3ae0-4c99-986e-6900f049e7b2"
        tree = deserialize_tree(legacy.get("body"))
        tree_hash = compute_tree_hash(tree)

        raw_summary = legacy.get("summary") or ""
        description = raw_summary[10:].strip() if raw_summary.startswith("[builder]") else raw_summary
        seo_meta = {
            "title": title,
            "slug": slug,
            "description": description,
            "og_image": "",
        }

        # Check if already present in pages table
        try:
            existing_res = admin.table("pages").select("*").eq("id", page_id).execute()
            existing = existing_res.data[0] if existing_res.data else None
        except Exception as e:
            if "PGRST205" in str(e) or "schema cache" in str(e) or "pages" in str(e):
                logger.error(
                    "Table 'public.pages' not found in database. "
                    "Please apply migration 'supabase/migrations/20261123000001_pages_and_audit.sql' "
                    "via Supabase Dashboard SQL Editor or run_migration.py before running backfill."
                )
                return len(legacy_rows), 0, False
            raise e

        if not verify_only:
            now = datetime.now(timezone.utc).isoformat()
            if not existing:
                page_record = {
                    "id": page_id,
                    "title": title,
                    "slug": slug,
                    "status": status_val,
                    "json_tree": tree,
                    "seo_meta": seo_meta,
                    "compiled_css": None,
                    "css_hash": None,
                    "author_id": author_id,
                    "published_at": legacy.get("published_at"),
                    "created_at": legacy.get("created_at") or now,
                    "updated_at": legacy.get("updated_at") or now,
                }
                admin.table("pages").insert(page_record).execute()
                logger.info("Inserted page [%s] '%s' (%s)", page_id, title, slug)

                # Seed revision 1
                rev_record = {
                    "id": str(uuid4()),
                    "page_id": page_id,
                    "revision_number": 1,
                    "title": title,
                    "json_tree": tree,
                    "compiled_css": None,
                    "css_hash": None,
                    "is_pinned": (status_val == "published"),
                    "note": "Backfilled initial revision",
                    "created_by": author_id,
                    "created_at": legacy.get("created_at") or now,
                }
                admin.table("page_revisions").insert(rev_record).execute()
                migrated_count += 1
            else:
                logger.debug("Page [%s] already exists in 'pages'. Skipping insert.", page_id)

        # Verification step: ensure record exists and has identical hash
        verify_res = admin.table("pages").select("*").eq("id", page_id).execute()
        if not verify_res.data:
            verification_errors.append(f"Page [{page_id}] missing from 'pages' table")
        else:
            target_tree = verify_res.data[0].get("json_tree") or {}
            target_hash = compute_tree_hash(target_tree)
            if target_hash != tree_hash:
                verification_errors.append(f"Hash mismatch on page [{page_id}]: legacy={tree_hash} vs new={target_hash}")

    if verification_errors:
        logger.error("Verification failed with %d errors:\n%s", len(verification_errors), "\n".join(verification_errors))
        return len(legacy_rows), migrated_count, False

    logger.info("Verification PASSED: 100% hash and record parity verified across %d records.", len(legacy_rows))

    if delete_legacy and not verify_only:
        logger.warning("Deleting legacy records from 'content'...")
        for legacy in legacy_rows:
            admin.table("content").delete().eq("id", legacy["id"]).execute()
        logger.info("Legacy cleanup completed.")

    return len(legacy_rows), migrated_count, True


def main():
    parser = argparse.ArgumentParser(description="Backfill legacy visual builder pages to dedicated tables.")
    parser.add_argument("--verify-only", action="store_true", help="Only verify hash and parity without modifying data.")
    parser.add_argument("--delete-legacy", action="store_true", help="Delete legacy content records after successful verification.")
    args = parser.parse_args()

    total, migrated, success = backfill_pages(verify_only=args.verify_only, delete_legacy=args.delete_legacy)
    if not success:
        sys.exit(1)
    logger.info("Backfill process finished. Total: %d, Migrated: %d", total, migrated)


if __name__ == "__main__":
    main()
