/**
 * API client methods for Multi-Page Sites, Blocks, and Releases.
 */

import { api } from './api';
import type {
  Site,
  SiteBlock,
  PageHierarchyNode,
  SitePageItem,
  PrepublishCheckResponse,
  SitePublishResponse,
} from '../types/site';

export const siteApi = {
  // Sites
  listSites: async (): Promise<Site[]> => {
    const res = await api.get<Site[]>('/sites');
    return res.data;
  },

  getSite: async (siteId: string): Promise<Site> => {
    const res = await api.get<Site>(`/sites/${siteId}`);
    return res.data;
  },

  getSitePages: async (siteId: string): Promise<SitePageItem[]> => {
    const res = await api.get<SitePageItem[]>(`/sites/${siteId}/pages`);
    return res.data;
  },

  createSite: async (payload: { name: string; slug: string; theme?: any }): Promise<Site> => {
    const res = await api.post<Site>('/sites', payload);
    return res.data;
  },

  updateSite: async (siteId: string, payload: Partial<Site>): Promise<Site> => {
    const res = await api.put<Site>(`/sites/${siteId}`, payload);
    return res.data;
  },

  deleteSite: async (siteId: string): Promise<{ deleted: boolean }> => {
    const res = await api.delete(`/sites/${siteId}`);
    return res.data;
  },

  // Page Hierarchy Tree
  getSiteTree: async (siteId: string): Promise<PageHierarchyNode[]> => {
    const res = await api.get<PageHierarchyNode[]>(`/sites/${siteId}/tree`);
    return res.data;
  },

  // Site Blocks
  listSiteBlocks: async (siteId: string): Promise<SiteBlock[]> => {
    const res = await api.get<SiteBlock[]>(`/sites/${siteId}/blocks`);
    return res.data;
  },

  createSiteBlock: async (siteId: string, payload: { name: string; block_type: string; json_tree: any }): Promise<SiteBlock> => {
    const res = await api.post<SiteBlock>(`/sites/${siteId}/blocks`, payload);
    return res.data;
  },

  updateSiteBlock: async (siteId: string, blockId: string, payload: { name?: string; block_type?: string; json_tree?: any }): Promise<SiteBlock> => {
    const res = await api.put<SiteBlock>(`/sites/${siteId}/blocks/${blockId}`, payload);
    return res.data;
  },

  deleteSiteBlock: async (siteId: string, blockId: string): Promise<{ deleted: boolean }> => {
    const res = await api.delete(`/sites/${siteId}/blocks/${blockId}`);
    return res.data;
  },

  // Pre-Publish Review & Release
  prepublishCheck: async (siteId: string): Promise<PrepublishCheckResponse> => {
    const res = await api.get<PrepublishCheckResponse>(`/sites/${siteId}/prepublish-check`);
    return res.data;
  },

  publishSite: async (siteId: string, payload: { selected_page_ids?: string[]; change_summary?: string; decouple_warnings?: boolean }): Promise<SitePublishResponse> => {
    const res = await api.post<SitePublishResponse>(`/sites/${siteId}/publish`, payload);
    return res.data;
  },

  // Public Resolution
  resolvePublicPath: async (siteSlug: string, path: string = '/'): Promise<any> => {
    const res = await api.get(`/public/sites/${siteSlug}/resolve`, { params: { path } });
    return res.data;
  },
};
