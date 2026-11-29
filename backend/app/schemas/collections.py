"""CMS Collections & Dynamic Data Schemas."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


FieldType = Literal["text", "richtext", "number", "image", "boolean", "date", "url"]


class CollectionFieldDefinition(BaseModel):
    name: str
    key: str
    type: FieldType
    required: bool = False
    default_value: Optional[Any] = None


class CollectionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    slug: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = None
    fields: List[CollectionFieldDefinition] = Field(default_factory=list)


class CollectionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    fields: Optional[List[CollectionFieldDefinition]] = None


class CollectionItemCreate(BaseModel):
    data: Dict[str, Any] = Field(default_factory=dict)
    status: Literal["draft", "published"] = "published"


class CollectionItemUpdate(BaseModel):
    data: Optional[Dict[str, Any]] = None
    status: Optional[Literal["draft", "published"]] = None


class CollectionResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: Optional[str] = None
    fields: List[CollectionFieldDefinition]
    items_count: int = 0
    created_at: str
    updated_at: str


class CollectionItemResponse(BaseModel):
    id: str
    collection_id: str
    collection_slug: str
    data: Dict[str, Any]
    status: str
    created_at: str
    updated_at: str
