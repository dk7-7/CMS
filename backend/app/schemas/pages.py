"""Pydantic validation schemas for the Visual Page Builder.
Supports nested JSON component trees, per-breakpoint styles, and page lifecycle.
"""

from __future__ import annotations
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator

CONTAINER_TYPES = {
    "section", "container", "columns", "grid", "cards", "gallery",
    "accordion", "tabs", "navbar", "footer", "global_block", "block",
    "card", "list", "form", "group", "stack", "box", "modal", "drawer"
}

def is_container_type(element_type: str) -> bool:
    return element_type in CONTAINER_TYPES


class StylePropertiesSchema(BaseModel):
    model_config = {"extra": "allow"}

    position: Optional[str] = None
    left: Optional[str] = None
    top: Optional[str] = None
    right: Optional[str] = None
    bottom: Optional[str] = None
    width: Optional[str] = None
    height: Optional[str] = None
    minWidth: Optional[str] = None
    maxWidth: Optional[str] = None
    minHeight: Optional[str] = None
    maxHeight: Optional[str] = None
    zIndex: Optional[int] = None

    display: Optional[str] = None
    flexDirection: Optional[str] = None
    justifyContent: Optional[str] = None
    alignItems: Optional[str] = None
    flexWrap: Optional[str] = None
    gap: Optional[str] = None
    gridTemplateColumns: Optional[str] = None

    paddingTop: Optional[str] = None
    paddingRight: Optional[str] = None
    paddingBottom: Optional[str] = None
    paddingLeft: Optional[str] = None
    marginTop: Optional[str] = None
    marginRight: Optional[str] = None
    marginBottom: Optional[str] = None
    marginLeft: Optional[str] = None

    fontFamily: Optional[str] = None
    fontSize: Optional[str] = None
    fontWeight: Optional[Any] = None
    fontStyle: Optional[str] = None
    lineHeight: Optional[str] = None
    letterSpacing: Optional[str] = None
    textAlign: Optional[str] = None
    color: Optional[str] = None
    textDecoration: Optional[str] = None
    textTransform: Optional[str] = None

    backgroundColor: Optional[str] = None
    backgroundImage: Optional[str] = None
    backgroundSize: Optional[str] = None
    backgroundPosition: Optional[str] = None
    backgroundRepeat: Optional[str] = None
    borderRadius: Optional[str] = None
    borderWidth: Optional[str] = None
    borderStyle: Optional[str] = None
    borderColor: Optional[str] = None

    boxShadow: Optional[str] = None
    opacity: Optional[float] = None
    overflow: Optional[str] = None
    transform: Optional[str] = None
    cursor: Optional[str] = None
    customCss: Optional[str] = None


class ResponsiveStylesSchema(BaseModel):
    desktop: StylePropertiesSchema = Field(default_factory=StylePropertiesSchema)
    tablet: Optional[StylePropertiesSchema] = None
    mobile: Optional[StylePropertiesSchema] = None


class ComponentNodeSchema(BaseModel):
    id: str
    type: str
    name: str
    category: str = "basics"
    props: Dict[str, Any] = Field(default_factory=dict)
    children: Optional[List[ComponentNodeSchema]] = None
    styles: ResponsiveStylesSchema = Field(default_factory=ResponsiveStylesSchema)
    bindings: Optional[Dict[str, str]] = None
    isLocked: Optional[bool] = False
    isHidden: Optional[bool] = False

    @field_validator("children")
    @classmethod
    def validate_children_allowed(cls, v: Optional[List[ComponentNodeSchema]], info) -> Optional[List[ComponentNodeSchema]]:
        return v


# Rebuild recursive model schema
ComponentNodeSchema.model_rebuild()


MAX_TREE_DEPTH = 20
MAX_TREE_NODES = 2000
MAX_CUSTOM_CODE_LENGTH = 10240  # 10 KB


def _validate_tree_metrics(node: ComponentNodeSchema, current_depth: int = 1) -> int:
    """Recursively validates maximum tree depth and returns total node count."""
    if current_depth > MAX_TREE_DEPTH:
        raise ValueError(f"Page tree depth exceeds maximum allowed limit of {MAX_TREE_DEPTH} levels")
    count = 1
    if node.children:
        for child in node.children:
            count += _validate_tree_metrics(child, current_depth + 1)
    return count


class PageMetaSchema(BaseModel):
    title: str
    slug: str
    description: Optional[str] = None
    ogImage: Optional[str] = None
    keywords: Optional[str] = None
    canonicalUrl: Optional[str] = None


class PageJSONTreeSchema(BaseModel):
    model_config = {"extra": "allow"}

    version: str = "1.0.0"
    root: ComponentNodeSchema
    meta: PageMetaSchema
    settings: Optional[Dict[str, Any]] = None
    customHeadCode: Optional[str] = None
    customFooterCode: Optional[str] = None

    @field_validator("root")
    @classmethod
    def validate_tree_structure(cls, v: ComponentNodeSchema) -> ComponentNodeSchema:
        total_nodes = _validate_tree_metrics(v, current_depth=1)
        if total_nodes > MAX_TREE_NODES:
            raise ValueError(f"Page tree contains {total_nodes} nodes, exceeding maximum limit of {MAX_TREE_NODES}")
        return v

    @field_validator("customHeadCode", "customFooterCode")
    @classmethod
    def validate_custom_code(cls, v: Optional[str]) -> Optional[str]:
        if v and len(v) > MAX_CUSTOM_CODE_LENGTH:
            raise ValueError(f"Custom code exceeds maximum allowed size of {MAX_CUSTOM_CODE_LENGTH} bytes")
        return v


class PageCreate(BaseModel):
    title: str
    slug: Optional[str] = None
    status: Optional[str] = "draft"
    json_tree: PageJSONTreeSchema
    seo_meta: Optional[PageMetaSchema] = None
    site_id: Optional[str] = None
    path: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = 0
    is_home: Optional[bool] = False
    show_in_nav: Optional[bool] = True
    block_overrides: Optional[Dict[str, Any]] = None


class PageUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    status: Optional[str] = None
    json_tree: Optional[PageJSONTreeSchema] = None
    seo_meta: Optional[PageMetaSchema] = None
    site_id: Optional[str] = None
    path: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = None
    is_home: Optional[bool] = None
    show_in_nav: Optional[bool] = None
    ready_revision_id: Optional[str] = None
    block_overrides: Optional[Dict[str, Any]] = None


class BreakGlassRequest(BaseModel):
    break_glass: bool = False
    reason: Optional[str] = None


class PageResponse(BaseModel):
    id: str
    title: str
    slug: str
    status: str
    json_tree: PageJSONTreeSchema
    seo_meta: Optional[PageMetaSchema] = None
    compiled_css: Optional[str] = None
    css_hash: Optional[str] = None
    data_origin: Optional[str] = "pages"
    site_id: Optional[str] = None
    path: Optional[str] = None
    parent_id: Optional[str] = None
    sort_order: Optional[int] = 0
    is_home: Optional[bool] = False
    show_in_nav: Optional[bool] = True
    ready_revision_id: Optional[str] = None
    block_overrides: Optional[Dict[str, Any]] = None
    published_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class PageRevisionResponse(BaseModel):
    id: str
    page_id: str
    revision_number: int
    title: str
    json_tree: PageJSONTreeSchema
    compiled_css: Optional[str] = None
    css_hash: Optional[str] = None
    is_pinned: Optional[bool] = False
    created_by: Optional[str] = None
    created_at: datetime
    note: Optional[str] = None
