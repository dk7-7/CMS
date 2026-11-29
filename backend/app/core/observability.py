import logging
from contextlib import contextmanager
from typing import Any, Dict, Iterator, Optional

from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode

from app.core.config import get_settings

logger = logging.getLogger(__name__)
_observability_initialized = False
_tracer = trace.get_tracer("ai_cms.observability")


def setup_observability() -> Dict[str, Any]:
    """Configure Arize Phoenix / OpenTelemetry tracing for ADK and Gemini calls."""
    global _observability_initialized
    settings = get_settings()
    status_info: Dict[str, Any] = {
        "provider": settings.OBSERVABILITY_PROVIDER,
        "enabled": False,
        "endpoint": settings.PHOENIX_COLLECTOR_ENDPOINT,
        "adk_instrumented": False,
    }

    if _observability_initialized:
        status_info["enabled"] = settings.PHOENIX_ENABLED
        return status_info

    if settings.OBSERVABILITY_PROVIDER == "phoenix" and settings.PHOENIX_ENABLED:
        try:
            from phoenix.otel import register

            register(
                project_name=settings.PHOENIX_PROJECT_NAME,
                endpoint=settings.PHOENIX_COLLECTOR_ENDPOINT,
                auto_instrument=False,
            )
            status_info["enabled"] = True
            try:
                from openinference.instrumentation.google_adk import GoogleADKInstrumentor

                GoogleADKInstrumentor().instrument()
                status_info["adk_instrumented"] = True
            except Exception as exc:  # pragma: no cover - optional instrumentation hook
                logger.warning("GoogleADKInstrumentor not active: %s", exc)
        except Exception as exc:  # pragma: no cover - collector may be offline in dev
            logger.warning("Phoenix telemetry setup skipped: %s", exc)

    _observability_initialized = True
    return status_info


@contextmanager
def trace_span(name: str, attributes: Optional[Dict[str, Any]] = None) -> Iterator[Any]:
    """Create an OpenTelemetry span safely even when collector is offline."""
    with _tracer.start_as_current_span(name) as span:
        if attributes:
            for key, value in attributes.items():
                if value is not None:
                    span.set_attribute(key, str(value) if not isinstance(value, (bool, int, float)) else value)
        try:
            yield span
        except Exception as exc:
            span.record_exception(exc)
            span.set_status(Status(StatusCode.ERROR, str(exc)))
            raise


def get_current_trace_id() -> Optional[str]:
    span = trace.get_current_span()
    if span and span.get_span_context().is_valid:
        return format(span.get_span_context().trace_id, "032x")
    return None
