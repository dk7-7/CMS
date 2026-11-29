from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class MediaVariant(BaseModel):
    width: int
    height: int
    format: str  # webp, avif, jpeg, etc.
    url: str
    size_bytes: int


class MediaItemResponse(BaseModel):
    id: str
    owner_id: Optional[str] = None
    filename: str
    file_path: str
    kind: str  # "image" | "video" | "document"
    mime: str
    size_bytes: int
    width: Optional[int] = None
    height: Optional[int] = None
    duration_s: Optional[float] = None
    poster_url: Optional[str] = None
    blurhash: Optional[str] = None
    alt_text: Optional[str] = None
    status: str = "ready"  # "uploading" | "processing" | "ready" | "failed"
    failure_reason: Optional[str] = None
    variants: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    folder: Optional[str] = "Default"
    tags: Optional[List[str]] = Field(default_factory=list)
    usage_count: int = 0
    url: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class MediaUpdatePayload(BaseModel):
    alt_text: Optional[str] = None
    filename: Optional[str] = None
    folder: Optional[str] = None
    tags: Optional[List[str]] = None


class AltTextSuggestionResponse(BaseModel):
    suggested_alt_text: str
