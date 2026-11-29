"""Multi-Page Sites & Visual Designer Hierarchy Endpoints."""

import logging
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from supabase import Client

from app.core.supabase import get_admin_client
from app.schemas.sites import (
    PageHierarchyNode,
    PrepublishCheckResponse,
    PublicSiteResolutionResponse,
    SiteBlockCreate,
    SiteBlockResponse,
    SiteBlockUpdate,
    SiteCreate,
    SitePageItemResponse,
    SitePublishRequest,
    SitePublishResponse,
    SiteResponse,
    SiteUpdate,
)
from app.services.site_service import SiteService

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Multi-Page Sites"])


# =============================================================================
# SITES CRUD
# =============================================================================

@router.get("/sites", response_model=List[SiteResponse])
async def list_sites(
    client: Client = Depends(get_admin_client),
):
    """Lists all configured multi-page sites."""
    return await SiteService.list_sites(client)


@router.post("/sites", response_model=SiteResponse, status_code=status.HTTP_201_CREATED)
async def create_site(
    payload: SiteCreate,
    client: Client = Depends(get_admin_client),
):
    """Creates a new multi-page site container."""
    return await SiteService.create_site(client, payload)


@router.get("/sites/{site_id}", response_model=SiteResponse)
async def get_site(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Retrieves site configuration and theme tokens."""
    return await SiteService.get_site(client, site_id)


@router.put("/sites/{site_id}", response_model=SiteResponse)
async def update_site(
    site_id: str,
    payload: SiteUpdate,
    client: Client = Depends(get_admin_client),
):
    """Updates site metadata, theme tokens, navigation, or settings."""
    return await SiteService.update_site(client, site_id, payload)


@router.delete("/sites/{site_id}")
async def delete_site(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Deletes a site and all associated blocks and releases."""
    return await SiteService.delete_site(client, site_id)


# =============================================================================
# SITE PAGES HIERARCHY TREE & LIST
# =============================================================================

@router.get("/sites/{site_id}/pages", response_model=List[SitePageItemResponse])
async def list_site_pages(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Retrieves flat list of all pages in this site sorted by sort_order."""
    return await SiteService.list_site_pages(client, site_id)


@router.get("/sites/{site_id}/tree", response_model=List[PageHierarchyNode])
async def get_site_page_tree(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Retrieves the hierarchical page tree with ordering, nesting, and status dots."""
    return await SiteService.get_site_page_tree(client, site_id)


# =============================================================================
# SITE BLOCKS (Layer 2: Shared Header, Footer, Announcement Bar)
# =============================================================================

@router.get("/sites/{site_id}/blocks", response_model=List[SiteBlockResponse])
async def list_site_blocks(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Lists shared site blocks for this site."""
    return await SiteService.list_site_blocks(client, site_id)


@router.post("/sites/{site_id}/blocks", response_model=SiteBlockResponse, status_code=status.HTTP_201_CREATED)
async def create_site_block(
    site_id: str,
    payload: SiteBlockCreate,
    client: Client = Depends(get_admin_client),
):
    """Creates a new shared section block (header, footer, etc.)."""
    return await SiteService.create_site_block(client, site_id, payload)


@router.get("/sites/{site_id}/blocks/{block_id}", response_model=SiteBlockResponse)
async def get_site_block(
    site_id: str,
    block_id: str,
    client: Client = Depends(get_admin_client),
):
    """Retrieves a single shared block definition."""
    return await SiteService.get_site_block(client, block_id)


@router.put("/sites/{site_id}/blocks/{block_id}", response_model=SiteBlockResponse)
async def update_site_block(
    site_id: str,
    block_id: str,
    payload: SiteBlockUpdate,
    client: Client = Depends(get_admin_client),
):
    """Updates a shared block and recompiles its scoped CSS."""
    return await SiteService.update_site_block(client, block_id, payload)


@router.delete("/sites/{site_id}/blocks/{block_id}")
async def delete_site_block(
    site_id: str,
    block_id: str,
    client: Client = Depends(get_admin_client),
):
    """Deletes a shared site block."""
    return await SiteService.delete_site_block(client, block_id)


# =============================================================================
# PRE-PUBLISH REVIEW & ATOMIC RELEASE
# =============================================================================

@router.get("/sites/{site_id}/prepublish-check", response_model=PrepublishCheckResponse)
async def prepublish_check(
    site_id: str,
    client: Client = Depends(get_admin_client),
):
    """Runs pre-publish audits: stages ready pages, lists draft exclusions, checks broken links."""
    return await SiteService.prepublish_check(client, site_id)


@router.post("/sites/{site_id}/publish", response_model=SitePublishResponse)
async def publish_site(
    site_id: str,
    payload: SitePublishRequest,
    client: Client = Depends(get_admin_client),
):
    """Executes atomic multi-page publish transaction via Release Snapshot pattern."""
    return await SiteService.publish_site(client, site_id, payload)


# =============================================================================
# PUBLIC SITE RESOLUTION & MACHINE ENDPOINTS
# =============================================================================

@router.get("/public/sites/{site_slug}/resolve")
async def resolve_public_site_path(
    site_slug: str,
    path: str = Query(default="/", description="Site path e.g. /about or /"),
    client: Client = Depends(get_admin_client),
):
    """Resolves a public URL against the active release snapshot with zero-FOUC payload."""
    return await SiteService.resolve_public_path(client, site_slug, path)


@router.get("/public/sites/{site_slug}/sitemap.xml")
async def get_site_sitemap(
    site_slug: str,
    client: Client = Depends(get_admin_client),
):
    """Generates dynamic XML sitemap for the active site release."""
    content = await SiteService.generate_sitemap(client, site_slug)
    return Response(content=content, media_type="application/xml")


@router.get("/public/sites/{site_slug}/llms.txt")
async def get_site_llms_txt(
    site_slug: str,
    client: Client = Depends(get_admin_client),
):
    """Generates dynamic markdown machine-readable index for LLM crawlers."""
    content = await SiteService.generate_llms_txt(client, site_slug)
    return Response(content=content, media_type="text/plain; charset=utf-8")
