/**
 * Multi-Page Sites & Global Shared Block TypeScript Types
 */

import type { PageJSONTree, PageStatus } from './builder';

export interface SiteThemeColors {
  primary: string;
  primary_hover: string;
  background: string;
  surface: string;
  text: string;
  text_muted: string;
  border: string;
}

export interface SiteThemeFonts {
  heading: string;
  body: string;
}

export interface SiteThemeSpacing {
  unit: string;
  container_max: string;
}

export interface SiteThemeRadii {
  sm: string;
  md: string;
  lg: string;
  full: string;
}

export interface SiteTheme {
  colors: SiteThemeColors;
  fonts: SiteThemeFonts;
  spacing: SiteThemeSpacing;
  radii: SiteThemeRadii;
}

export interface SiteNavItem {
  id: string;
  label: string;
  path: string;
  page_id?: string;
  target?: string;
  children?: SiteNavItem[];
}

export interface SiteSettings {
  custom_domain?: string | null;
  trailing_slash: boolean;
  robots_policy: string;
  favicon_url?: string | null;
  custom_404_page_id?: string | null;
}

export interface Site {
  id: string;
  name: string;
  slug: string;
  home_page_id?: string | null;
  active_release_id?: string | null;
  theme: SiteTheme;
  nav: SiteNavItem[];
  settings: SiteSettings;
  page_count?: number;
  active_release_number?: number | null;
  created_at: string;
  updated_at: string;
}

export type SiteBlockType = 'header' | 'footer' | 'banner' | 'custom';

export interface SiteBlock {
  id: string;
  site_id: string;
  name: string;
  block_type: SiteBlockType;
  json_tree: PageJSONTree;
  compiled_css?: string | null;
  css_hash?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PageHierarchyNode {
  id: string;
  title: string;
  slug: string;
  path: string;
  status: PageStatus | 'ready';
  parent_id?: string | null;
  sort_order: number;
  is_home: boolean;
  show_in_nav: boolean;
  ready_revision_id?: string | null;
  has_unsaved_changes?: boolean;
  children: PageHierarchyNode[];
}

export interface SitePageItem {
  id: string;
  site_id?: string | null;
  title: string;
  slug: string;
  path: string;
  status: string;
  sort_order: number;
  is_home: boolean;
  parent_id?: string | null;
  show_in_nav: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PrepublishCheckItem {
  page_id: string;
  title: string;
  path: string;
  status: string;
  is_ready: boolean;
  will_publish: boolean;
  revision_id?: string | null;
  issues: string[];
}

export interface PrepublishCheckResponse {
  site_id: string;
  staged_pages: PrepublishCheckItem[];
  draft_excluded_pages: PrepublishCheckItem[];
  modified_blocks: SiteBlock[];
  linter_warnings: string[];
  can_publish: boolean;
}

export interface SitePublishResponse {
  success: boolean;
  release_id: string;
  release_number: number;
  published_page_count: number;
  published_at: string;
  change_summary?: string | null;
}

export interface PublicPathResolutionResponse {
  site_id: string;
  site_name: string;
  site_slug: string;
  is_404: boolean;
  redirect_to?: string | null;
  redirect_status?: number;
  theme_css?: string | null;
  page?: {
    id: string;
    title: string;
    slug: string;
    path: string;
    json_tree: PageJSONTree;
    compiled_css?: string | null;
    css_hash?: string | null;
  } | null;
  blocks: SiteBlock[];
}
