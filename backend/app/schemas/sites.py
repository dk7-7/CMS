"""Pydantic Schemas for Multi-Page Sites, Site Blocks, and Release Snapshots."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SiteThemeColors(BaseModel):
    primary: str = "#0b6bcb"
    primary_hover: str = "#0a3d73"
    background: str = "#ffffff"
    surface: str = "#f4f9ff"
    text: str = "#111827"
    text_muted: str = "#64748b"
    border: str = "#e2e8f0"


class SiteThemeFonts(BaseModel):
    heading: str = "Inter, sans-serif"
    body: str = "system-ui, -apple-system, sans-serif"


class SiteThemeSpacing(BaseModel):
    unit: str = "8px"
    container_max: str = "1200px"


class SiteThemeRadii(BaseModel):
    sm: str = "4px"
    md: str = "8px"
    lg: str = "12px"
    full: str = "9999px"


class SiteThemeSchema(BaseModel):
    colors: SiteThemeColors = Field(default_factory=SiteThemeColors)
    fonts: SiteThemeFonts = Field(default_factory=SiteThemeFonts)
    spacing: SiteThemeSpacing = Field(default_factory=SiteThemeSpacing)
    radii: SiteThemeRadii = Field(default_factory=SiteThemeRadii)


class SiteNavItemSchema(BaseModel):
    id: str
    label: str
    path: str
    page_id: Optional[str] = None
    target: Optional[str] = "_self"
    children: Optional[List["SiteNavItemSchema"]] = None


class SiteSettingsSchema(BaseModel):
    custom_domain: Optional[str] = None
    trailing_slash: bool = False
    robots_policy: str = "index, follow"
    favicon_url: Optional[str] = None
    custom_404_page_id: Optional[str] = None


class SiteCreate(BaseModel):
    name: str
    slug: str
    theme: Optional[SiteThemeSchema] = None
    nav: Optional[List[SiteNavItemSchema]] = None
    settings: Optional[SiteSettingsSchema] = None


class SiteUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    home_page_id: Optional[str] = None
    theme: Optional[Dict[str, Any]] = None
    nav: Optional[List[Dict[str, Any]]] = None
    settings: Optional[Dict[str, Any]] = None


class SiteBlockCreate(BaseModel):
    name: str
    block_type: str = "custom"  # "header", "footer", "banner", "custom"
    json_tree: Dict[str, Any]


class SiteBlockUpdate(BaseModel):
    name: Optional[str] = None
    block_type: Optional[str] = None
    json_tree: Optional[Dict[str, Any]] = None


class SiteBlockResponse(BaseModel):
    id: str
    site_id: str
    name: str
    block_type: str
    json_tree: Dict[str, Any]
    compiled_css: Optional[str] = None
    css_hash: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class SitePageItemResponse(BaseModel):
    id: str
    site_id: Optional[str] = None
    title: str
    slug: str
    path: str
    status: str
    sort_order: int = 0
    is_home: bool = False
    parent_id: Optional[str] = None
    show_in_nav: bool = True
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class SiteReleaseResponse(BaseModel):
    id: str
    site_id: str
    release_number: int
    manifest: Dict[str, Any]
    theme_css: str
    theme_css_hash: str
    block_hashes: Dict[str, Any]
    published_by_id: Optional[str] = None
    change_summary: Optional[str] = None
    created_at: datetime


class SiteResponse(BaseModel):
    id: str
    name: str
    slug: str
    home_page_id: Optional[str] = None
    active_release_id: Optional[str] = None
    theme: Dict[str, Any]
    nav: List[Dict[str, Any]]
    settings: Dict[str, Any]
    page_count: Optional[int] = 0
    active_release_number: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class PageHierarchyNode(BaseModel):
    id: str
    title: str
    slug: str
    path: str
    status: str
    parent_id: Optional[str] = None
    sort_order: int
    is_home: bool
    show_in_nav: bool
    ready_revision_id: Optional[str] = None
    has_unsaved_changes: Optional[bool] = False
    children: List["PageHierarchyNode"] = Field(default_factory=list)


class PrepublishCheckItem(BaseModel):
    page_id: str
    title: str
    path: str
    status: str
    is_ready: bool
    will_publish: bool
    revision_id: Optional[str] = None
    issues: List[str] = Field(default_factory=list)


class PrepublishCheckResponse(BaseModel):
    site_id: str
    staged_pages: List[PrepublishCheckItem]
    draft_excluded_pages: List[PrepublishCheckItem]
    modified_blocks: List[Dict[str, Any]]
    linter_warnings: List[str]
    can_publish: bool


class SitePublishRequest(BaseModel):
    selected_page_ids: Optional[List[str]] = None
    change_summary: Optional[str] = None
    decouple_warnings: bool = False


class SitePublishResponse(BaseModel):
    success: bool
    release_id: str
    release_number: int
    published_page_count: int
    published_at: datetime
    change_summary: Optional[str] = None


class PublicSiteResolutionResponse(BaseModel):
    site: Dict[str, Any]
    release: Dict[str, Any]
    page: Optional[Dict[str, Any]] = None
    blocks: Dict[str, Any] = Field(default_factory=dict)
    theme_css: str
    is_redirect: bool = False
    redirect_url: Optional[str] = None
    redirect_status: Optional[int] = None
    is_404: bool = False
