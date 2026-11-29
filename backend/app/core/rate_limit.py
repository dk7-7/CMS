from collections import defaultdict
from datetime import datetime, timezone
import time
from typing import Dict, List
from fastapi import HTTPException, Request, status

# In-memory sliding window rate limiter
_request_timestamps: Dict[str, List[float]] = defaultdict(list)


def check_ai_rate_limit(request: Request, max_requests_per_minute: int = 15):
    """Enforces per-client rate limit on generative AI & RAG endpoints to prevent quota exhaustion."""
    # Key by authenticated user or client IP
    auth_header = request.headers.get("Authorization", "")
    client_id = auth_header[-16:] if len(auth_header) > 20 else (request.client.host if request.client else "unknown")

    now = time.time()
    window_start = now - 60.0

    # Prune old timestamps
    timestamps = [t for t in _request_timestamps[client_id] if t > window_start]
    if len(timestamps) >= max_requests_per_minute:
        retry_after = int(60.0 - (now - timestamps[0]))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded. Maximum {max_requests_per_minute} AI operations per minute allowed.",
            headers={"Retry-After": str(max(retry_after, 1))},
        )

    timestamps.append(now)
    _request_timestamps[client_id] = timestamps
