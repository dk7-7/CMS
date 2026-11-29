"""CMS Collections Service.
Manages custom content collections (e.g., Blog Posts, Products, Testimonials)
and dynamic records bound into visual pages.
"""

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4
from fastapi import HTTPException, status
from app.schemas.collections import (
    CollectionCreate,
    CollectionUpdate,
    CollectionItemCreate,
    CollectionItemUpdate,
)

logger = logging.getLogger(__name__)

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "cms_collections.json"
DATA_FILE.parent.mkdir(parents=True, exist_ok=True)

# In-memory store
_COLLECTIONS: Dict[str, Dict[str, Any]] = {}
_COLLECTION_ITEMS: Dict[str, List[Dict[str, Any]]] = {}


def _save_to_disk() -> None:
    try:
        data = {
            "collections": list(_COLLECTIONS.values()),
            "items": _COLLECTION_ITEMS,
        }
        with open(DATA_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, default=str)
    except Exception as e:
        logger.warning(f"Could not persist collections to disk: {e}")


def _load_from_disk() -> None:
    if not DATA_FILE.exists():
        _seed_default_collections()
        return
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            for c in data.get("collections", []):
                _COLLECTIONS[c["id"]] = c
            for col_id, items in data.get("items", {}).items():
                _COLLECTION_ITEMS[col_id] = items
    except Exception as e:
        logger.warning(f"Could not read collections from disk: {e}")
        _seed_default_collections()


def _seed_default_collections() -> None:
    now = datetime.now(timezone.utc).isoformat()
    blog_col_id = "col-blog-posts"
    _COLLECTIONS[blog_col_id] = {
        "id": blog_col_id,
        "name": "Blog Posts",
        "slug": "blog-posts",
        "description": "Company articles and editorial stories",
        "fields": [
            {"name": "Title", "key": "title", "type": "text", "required": True},
            {"name": "Author", "key": "author", "type": "text", "required": False},
            {"name": "Cover Image", "key": "cover_image", "type": "image", "required": False},
            {"name": "Excerpt", "key": "excerpt", "type": "text", "required": False},
            {"name": "Content", "key": "content", "type": "richtext", "required": False},
        ],
        "created_at": now,
        "updated_at": now,
    }
    _COLLECTION_ITEMS[blog_col_id] = [
        {
            "id": "post-1",
            "collection_id": blog_col_id,
            "collection_slug": "blog-posts",
            "data": {
                "title": "Introducing Modern Drag and Drop in Aether CMS",
                "author": "Antigravity Engineering",
                "cover_image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
                "excerpt": "Build responsive visual pages directly in your browser with sub-pixel snapping.",
                "content": "Designing modern websites requires precise layout control and fluid responsiveness.",
            },
            "status": "published",
            "created_at": now,
            "updated_at": now,
        },
        {
            "id": "post-2",
            "collection_id": blog_col_id,
            "collection_slug": "blog-posts",
            "data": {
                "title": "Mastering Responsive Breakpoints",
                "author": "Elena Vance",
                "cover_image": "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80",
                "excerpt": "How cascading styles empower designers across Desktop, Tablet, and Mobile devices.",
                "content": "A deep dive into breakpoint cascading and fluid typography rules.",
            },
            "status": "published",
            "created_at": now,
            "updated_at": now,
        },
    ]
    _save_to_disk()


_load_from_disk()


class CollectionService:
    @staticmethod
    def list_collections() -> List[Dict[str, Any]]:
        result = []
        for c in _COLLECTIONS.values():
            items = _COLLECTION_ITEMS.get(c["id"], [])
            result.append({**c, "items_count": len(items)})
        return result

    @staticmethod
    def get_collection(col_id_or_slug: str) -> Dict[str, Any]:
        matched = _COLLECTIONS.get(col_id_or_slug)
        if not matched:
            for c in _COLLECTIONS.values():
                if c["slug"] == col_id_or_slug:
                    matched = c
                    break
        if not matched:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")
        items = _COLLECTION_ITEMS.get(matched["id"], [])
        return {**matched, "items_count": len(items)}

    @staticmethod
    def create_collection(payload: CollectionCreate) -> Dict[str, Any]:
        # Validate slug uniqueness
        for c in _COLLECTIONS.values():
            if c["slug"] == payload.slug:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Collection slug already exists")
        now = datetime.now(timezone.utc).isoformat()
        col_id = f"col-{uuid4().hex[:8]}"
        record = {
            "id": col_id,
            "name": payload.name,
            "slug": payload.slug,
            "description": payload.description or "",
            "fields": [f.model_dump() for f in payload.fields],
            "created_at": now,
            "updated_at": now,
        }
        _COLLECTIONS[col_id] = record
        _COLLECTION_ITEMS[col_id] = []
        _save_to_disk()
        return {**record, "items_count": 0}

    @staticmethod
    def delete_collection(col_id: str) -> None:
        if col_id in _COLLECTIONS:
            del _COLLECTIONS[col_id]
            _COLLECTION_ITEMS.pop(col_id, None)
            _save_to_disk()

    # --- Items ---
    @staticmethod
    def list_items(col_id_or_slug: str, status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        col = CollectionService.get_collection(col_id_or_slug)
        items = _COLLECTION_ITEMS.get(col["id"], [])
        if status_filter:
            items = [i for i in items if i.get("status") == status_filter]
        return items

    @staticmethod
    def create_item(col_id_or_slug: str, payload: CollectionItemCreate) -> Dict[str, Any]:
        col = CollectionService.get_collection(col_id_or_slug)
        now = datetime.now(timezone.utc).isoformat()
        item_id = f"item-{uuid4().hex[:8]}"
        item = {
            "id": item_id,
            "collection_id": col["id"],
            "collection_slug": col["slug"],
            "data": payload.data,
            "status": payload.status,
            "created_at": now,
            "updated_at": now,
        }
        _COLLECTION_ITEMS.setdefault(col["id"], []).append(item)
        _save_to_disk()
        return item

    @staticmethod
    def update_item(col_id_or_slug: str, item_id: str, payload: CollectionItemUpdate) -> Dict[str, Any]:
        col = CollectionService.get_collection(col_id_or_slug)
        items = _COLLECTION_ITEMS.get(col["id"], [])
        matched = next((i for i in items if i["id"] == item_id), None)
        if not matched:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

        now = datetime.now(timezone.utc).isoformat()
        if payload.data is not None:
            matched["data"].update(payload.data)
        if payload.status is not None:
            matched["status"] = payload.status
        matched["updated_at"] = now
        _save_to_disk()
        return matched

    @staticmethod
    def delete_item(col_id_or_slug: str, item_id: str) -> None:
        col = CollectionService.get_collection(col_id_or_slug)
        items = _COLLECTION_ITEMS.get(col["id"], [])
        _COLLECTION_ITEMS[col["id"]] = [i for i in items if i["id"] != item_id]
        _save_to_disk()
