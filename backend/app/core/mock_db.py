"""Resilient fallback repository for local offline development when Supabase URL is placeholder."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

# In-memory store for dev resilience
_MEMORY_DB: Dict[str, List[Dict[str, Any]]] = {
    "profiles": [
        {
            "id": "6163ddc2-32be-4c7e-b9b0-e57a5e0f8d3c",
            "email": "admin@example.com",
            "full_name": "System Administrator",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    ],
    "categories": [
        {"id": "cat-1", "name": "Technology", "slug": "technology", "description": "Tech & Platforms"},
        {"id": "cat-2", "name": "AI & Research", "slug": "ai-research", "description": "Agents & LLMs"},
        {"id": "cat-3", "name": "Architecture", "slug": "architecture", "description": "Backend Systems"},
    ],
    "tags": [
        {"id": "tag-1", "name": "FastAPI", "slug": "fastapi"},
        {"id": "tag-2", "name": "Supabase", "slug": "supabase"},
        {"id": "tag-3", "name": "Google ADK", "slug": "google-adk"},
    ],
    "content": [
        {
            "id": "cnt-1",
            "title": "Welcome to AetherCMS Architecture",
            "slug": "welcome-to-aethercms-architecture",
            "body": "<p>AetherCMS adopts WordPress architectural principles with controlled AI agents.</p>",
            "body_md": "# Welcome to AetherCMS Architecture\n\nAetherCMS adopts WordPress architectural principles with controlled AI agents.",
            "summary": "Core architectural thesis and WordPress parallels.",
            "status": "draft",
            "category_id": "cat-1",
            "author_id": "6163ddc2-32be-4c7e-b9b0-e57a5e0f8d3c",
            "created_by_agent": False,
            "published_at": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    ],
    "content_tags": [],
    "approvals": [],
    "media": [],
    "documents": [],
    "chunks": [],
    "agent_runs": [],
    "activity_log": [],
    "pages": [],
    "page_revisions": [],
    "collections": [],
    "collection_items": [],
    "event_dead_letter": [],
}


class _Response:
    """Mimics the supabase-py postgrest Response object."""
    def __init__(self, data: list):
        self.data = data
        self.count = len(data)


class MockQueryBuilder:
    """
    Chainable query builder that mirrors supabase-py's PostgREST client.

    Supports:
      .select().eq().execute()
      .insert(payload).execute()
      .update(payload).eq().execute()
      .upsert(payload).execute()
      .delete().eq().execute()
    """

    def __init__(self, table_name: str):
        self.table_name = table_name
        self._filters: List[tuple] = []
        self._limit: Optional[int] = None
        self._order_by: Optional[str] = None
        self._desc: bool = False
        self._range: Optional[tuple] = None
        # Pending operation data
        self._pending_insert: Optional[list] = None
        self._pending_update: Optional[dict] = None
        self._pending_upsert: Optional[list] = None
        self._pending_delete: bool = False

    # --- Chainable modifiers ---

    def select(self, columns: str = "*"):
        return self

    def eq(self, column: str, value: Any):
        self._filters.append((column, "eq", value))
        return self

    def neq(self, column: str, value: Any):
        self._filters.append((column, "neq", value))
        return self

    def ilike(self, column: str, pattern: str):
        self._filters.append((column, "ilike", pattern))
        return self

    def in_(self, column: str, values: list):
        self._filters.append((column, "in", values))
        return self

    def order(self, column: str, desc: bool = False):
        self._order_by = column
        self._desc = desc
        return self

    def limit(self, count: int):
        self._limit = count
        return self

    def range(self, start: int, end: int):
        self._range = (start, end)
        return self

    def single(self):
        """Return the first matching row or None."""
        self._limit = 1
        return self

    def maybe_single(self):
        """Like single() but doesn't error if no rows."""
        return self.single()

    # --- Mutation starters (all return self for chaining) ---

    def insert(self, payload: Any):
        rows = payload if isinstance(payload, list) else [payload]
        self._pending_insert = rows
        return self

    def update(self, payload: Dict[str, Any]):
        self._pending_update = payload
        return self

    def upsert(self, payload: Any, on_conflict: str = ""):
        rows = payload if isinstance(payload, list) else [payload]
        self._pending_upsert = rows
        return self

    def delete(self):
        self._pending_delete = True
        return self

    # --- Terminal ---

    def _apply_filters(self, items: List[dict]) -> List[dict]:
        for col, op, val in self._filters:
            if op == "eq":
                items = [x for x in items if str(x.get(col)) == str(val)]
            elif op == "neq":
                items = [x for x in items if str(x.get(col)) != str(val)]
            elif op == "ilike":
                clean_val = val.replace("%", "").lower()
                items = [x for x in items if clean_val in str(x.get(col, "")).lower()]
            elif op == "in":
                items = [x for x in items if x.get(col) in val]
        return items

    def execute(self) -> _Response:
        table = _MEMORY_DB.setdefault(self.table_name, [])

        # INSERT
        if self._pending_insert is not None:
            inserted = []
            for r in self._pending_insert:
                row = dict(r)
                if "id" not in row:
                    row["id"] = str(uuid4())
                now = datetime.now(timezone.utc).isoformat()
                row.setdefault("created_at", now)
                row.setdefault("updated_at", now)
                table.append(row)
                inserted.append(row)
            return _Response(inserted)

        # UPSERT
        if self._pending_upsert is not None:
            upserted = []
            for r in self._pending_upsert:
                row = dict(r)
                if "id" not in row:
                    row["id"] = str(uuid4())
                # Try to find existing row by id
                existing = [x for x in table if x.get("id") == row.get("id")]
                if existing:
                    existing[0].update(row)
                    upserted.append(existing[0])
                else:
                    now = datetime.now(timezone.utc).isoformat()
                    row.setdefault("created_at", now)
                    row.setdefault("updated_at", now)
                    table.append(row)
                    upserted.append(row)
            return _Response(upserted)

        # UPDATE (needs filters)
        if self._pending_update is not None:
            matched = self._apply_filters(table)
            for item in matched:
                item.update(self._pending_update)
                item["updated_at"] = datetime.now(timezone.utc).isoformat()
            return _Response(matched)

        # DELETE (needs filters)
        if self._pending_delete:
            matched = self._apply_filters(table)
            matched_ids = {id(x) for x in matched}
            _MEMORY_DB[self.table_name] = [x for x in table if id(x) not in matched_ids]
            return _Response(matched)

        # SELECT (default)
        items = list(table)
        items = self._apply_filters(items)

        if self._order_by:
            items.sort(
                key=lambda x: x.get(self._order_by, ""),
                reverse=self._desc,
            )

        if self._range:
            start, end = self._range
            items = items[start : end + 1]

        if self._limit:
            items = items[: self._limit]

        return _Response(items)


class MockStorageBucket:
    """Mimics supabase storage bucket operations."""

    def __init__(self, bucket_name: str):
        self.bucket_name = bucket_name
        self._files: Dict[str, bytes] = {}

    def upload(self, path: str, file: bytes, file_options: dict = None):
        self._files[path] = file
        return {"Key": f"{self.bucket_name}/{path}"}

    def create_signed_url(self, path: str, expires_in: int = 3600):
        return {"signedURL": f"http://127.0.0.1:8000/static/{self.bucket_name}/{path}"}

    def download(self, path: str):
        return self._files.get(path, b"")


class MockStorageClient:
    """Mimics supabase.storage interface."""

    def __init__(self):
        self._buckets: Dict[str, MockStorageBucket] = {}

    def from_(self, bucket_name: str) -> MockStorageBucket:
        if bucket_name not in self._buckets:
            self._buckets[bucket_name] = MockStorageBucket(bucket_name)
        return self._buckets[bucket_name]


class MockSupabaseClient:
    """Mock Supabase Client that emulates PostgREST and RPC locally when live cloud is unconfigured."""

    def __init__(self):
        self.storage = MockStorageClient()

    def table(self, table_name: str) -> MockQueryBuilder:
        return MockQueryBuilder(table_name)

    def rpc(self, fn_name: str, params: dict) -> _Response:
        return _Response([])
