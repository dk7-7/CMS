"""Internal Two-Tier Event Dispatcher for AetherCMS.

Tier 1: Atomic Governance & Audit Logs (executed synchronously inside database transactions).
Tier 2: Asynchronous Telemetry & Hooks (executed via FastAPI BackgroundTasks or async tasks
         with 3 retries, backoff, and dead-letter queue routing).
"""

import asyncio
import logging
import random
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional
from uuid import uuid4

from app.core.supabase import get_admin_client

logger = logging.getLogger(__name__)


async def record_dead_letter(event_name: str, payload: Dict[str, Any], error_message: str, retry_count: int = 3):
    """Logs permanently failed background events into public.event_dead_letter."""
    try:
        admin = get_admin_client()
        record = {
            "id": str(uuid4()),
            "event_name": event_name,
            "payload": payload,
            "error_message": error_message,
            "retry_count": retry_count,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        admin.table("event_dead_letter").insert(record).execute()
        logger.warning("Event recorded in dead-letter queue: %s (%s)", event_name, error_message)
    except Exception as d_err:
        logger.error("Failed to write to event_dead_letter: %s", d_err)


async def execute_handler_with_retry(
    handler: Callable,
    event_name: str,
    actor: str,
    entity: str,
    entity_id: str,
    metadata: Dict[str, Any],
    max_retries: int = 3,
):
    """Executes a handler with exponential backoff and jitter; dumps to dead-letter queue on failure."""
    attempt = 0
    payload = {"actor": actor, "entity": entity, "entity_id": entity_id, "metadata": metadata}
    last_error = ""

    while attempt < max_retries:
        try:
            if asyncio.iscoroutinefunction(handler):
                await handler(actor, entity, entity_id, metadata)
            else:
                handler(actor, entity, entity_id, metadata)
            return
        except Exception as e:
            attempt += 1
            last_error = str(e)
            logger.warning(
                "Handler %s for %s failed on attempt %d/%d: %s",
                getattr(handler, "__name__", "unknown"),
                event_name,
                attempt,
                max_retries,
                e,
            )
            if attempt < max_retries:
                backoff_time = (0.2 * (2 ** (attempt - 1))) + random.uniform(0.05, 0.15)
                await asyncio.sleep(backoff_time)

    # All retries exhausted
    logger.error("All retries exhausted for event %s. Routing to dead-letter queue.", event_name)
    await record_dead_letter(event_name, payload, last_error, retry_count=max_retries)


class EventBus:
    """Two-tier event bus supporting async emit and background task scheduling."""

    def __init__(self):
        self._handlers: Dict[str, List[Callable]] = defaultdict(list)

    def subscribe(self, event_name: str, handler: Callable):
        self._handlers[event_name].append(handler)
        logger.debug("Subscribed %s to %s", getattr(handler, "__name__", str(handler)), event_name)

    async def emit(
        self,
        event_name: str,
        actor: str,
        entity: str,
        entity_id: str,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        """Dispatches an event to all registered async handlers with resilient retry logic."""
        meta = metadata or {}
        logger.info("Event emitted: %s by %s on %s:%s", event_name, actor, entity, entity_id)
        handlers = self._handlers.get(event_name, [])
        for handler in handlers:
            asyncio.create_task(
                execute_handler_with_retry(handler, event_name, actor, entity, entity_id, meta)
            )


event_bus = EventBus()
