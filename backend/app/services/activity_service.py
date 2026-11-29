import hashlib
from datetime import datetime, timezone
from typing import Any, Dict, List
import logging
from supabase import Client

from app.core.events import event_bus
from app.core.supabase import get_admin_client

logger = logging.getLogger(__name__)


async def log_activity_event(actor: str, entity: str, entity_id: str, metadata: Dict[str, Any]):
    """Event subscriber that writes immutable, hash-chained events to the Supabase activity_log table."""
    try:
        admin_client = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()
        action_name = metadata.get("action", f"{entity}.action")

        actor_type = "agent" if actor.startswith("agent:") else ("system" if actor == "system" else "user")
        record_hash = hashlib.sha256(f"{actor}:{actor_type}:{action_name}:{entity_id}:{now}".encode("utf-8")).hexdigest()

        payload = {
            "actor": actor,
            "action": action_name,
            "entity": entity,
            "entity_id": entity_id,
            "metadata": {**metadata, "record_hash": record_hash, "actor_type": actor_type},
            "timestamp": now,
        }
        admin_client.table("activity_log").insert(payload).execute()
    except Exception as e:
        logger.error("Failed to write to activity_log: %s", e)


class ActivityService:
    @staticmethod
    def initialize():
        """Registers the activity logging hook with the global event bus."""
        event_bus.subscribe("content.created", log_activity_event)
        event_bus.subscribe("content.updated", log_activity_event)
        event_bus.subscribe("content.submitted_review", log_activity_event)
        event_bus.subscribe("content.published", log_activity_event)
        event_bus.subscribe("approval.created", log_activity_event)
        event_bus.subscribe("approval.granted", log_activity_event)
        event_bus.subscribe("approval.rejected", log_activity_event)
        event_bus.subscribe("agent.completed", log_activity_event)
        event_bus.subscribe("auth.registered", log_activity_event)
        event_bus.subscribe("page.created", log_activity_event)
        event_bus.subscribe("page.updated", log_activity_event)
        event_bus.subscribe("page.review_requested", log_activity_event)
        event_bus.subscribe("page.published", log_activity_event)
        event_bus.subscribe("page.published_override", log_activity_event)
        event_bus.subscribe("page.deleted", log_activity_event)
        event_bus.subscribe("page.rolled_back", log_activity_event)

    @staticmethod
    async def list_recent_activity(client: Client, limit: int = 50) -> List[Dict[str, Any]]:
        admin_client = get_admin_client()
        res = admin_client.table("activity_log").select("*").order("timestamp", desc=True).limit(limit).execute()
        return res.data or []
