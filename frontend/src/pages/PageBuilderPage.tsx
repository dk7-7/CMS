import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
const genId = (prefix: string) => `${prefix}-${Math.random().toString(36).substring(2, 8)}`;
import type {
  PageJSONTree,
  ComponentNode,
  Breakpoint,
  PageMeta,
  PageStatus,
  FrameDimension,
} from '../types/builder';
import { isContainerElement, DEFAULT_FRAME, FRAME_PRESETS } from '../types/builder';
import { ELEMENT_REGISTRY, SECTION_TEMPLATES, MODERN_FONT_STACK } from '../components/builder/elements/registry';
import { BuilderTopBar } from '../components/builder/topbar/BuilderTopBar';
import { ElementLibrary } from '../components/builder/sidebar/ElementLibrary';
import { BuilderCanvas } from '../components/builder/canvas/BuilderCanvas';
import { PropertiesPanel } from '../components/builder/properties/PropertiesPanel';
import { PageRenderer } from '../components/builder/renderer/PageRenderer';
import { PageSettingsModal } from '../components/builder/modals/PageSettingsModal';
import { PageHistoryModal } from '../components/builder/modals/PageHistoryModal';
import { CollectionsManagerModal } from '../components/builder/modals/CollectionsManagerModal';
import { ShortcutsModal } from '../components/builder/modals/ShortcutsModal';
import { PrepublishReviewModal } from '../components/builder/modals/PrepublishReviewModal';
import { useBuilderHistory } from '../components/builder/hooks/useBuilderHistory';
import { useAutosave } from '../components/builder/hooks/useAutosave';
import { api } from '../lib/api';
import { siteApi } from '../lib/siteApi';
import { mediaApi } from '../lib/mediaApi';
import type { MediaItem } from '../types/media';
import type { Site, PageHierarchyNode, SiteBlock } from '../types/site';
import { flattenPagesTree } from '../lib/linkResolver';
import { ExternalLink, Check, AlertCircle } from 'lucide-react';

const DEFAULT_TREE: PageJSONTree = {
  version: '1.0.0',
  settings: {
    frame: {
      presetId: 'desktop-1440',
      width: 1440,
      height: 900,
      aspectRatio: '16:10',
    },
    zoomMode: 'fit',
  },
  root: {
    id: 'root-section',
    type: 'section',
    name: 'Hero Section',
    category: 'layout',
    props: {
      tag: 'section',
    },
    styles: {
      desktop: {
        width: '100%',
        minHeight: 'var(--frame-h, 900px)',
        paddingTop: '64px',
        paddingBottom: '64px',
        paddingLeft: '32px',
        paddingRight: '32px',
        backgroundColor: '#f4f9ff',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
      },
      tablet: {
        minHeight: 'var(--frame-h, 1024px)',
        paddingTop: '48px',
        paddingBottom: '48px',
        paddingLeft: '24px',
        paddingRight: '24px',
      },
      mobile: {
        minHeight: 'var(--frame-h, 844px)',
        paddingTop: '40px',
        paddingBottom: '40px',
        paddingLeft: '16px',
        paddingRight: '16px',
      },
    },
    children: [
      {
        id: 'heading-hero',
        type: 'heading',
        name: 'Hero Heading',
        category: 'basics',
        props: {
          text: 'Build Exceptional Web Experiences with Speed',
          level: 1,
        },
        styles: {
          desktop: {
            fontSize: 'clamp(36px, 4.5vw, 60px)',
            lineHeight: '1.15',
            fontWeight: '800',
            color: '#0a3d73',
            textAlign: 'center',
            maxWidth: '16ch',
            marginBottom: '24px',
            fontFamily: MODERN_FONT_STACK,
          },
          tablet: {
            fontSize: 'clamp(30px, 4vw, 44px)',
            maxWidth: '16ch',
            marginBottom: '20px',
          },
          mobile: {
            fontSize: 'clamp(26px, 6vw, 34px)',
            maxWidth: '14ch',
            marginBottom: '16px',
          },
        },
      },
      {
        id: 'text-sub',
        type: 'text',
        name: 'Subtitle',
        category: 'basics',
        props: {
          text: 'Design responsive, high-converting digital experiences with precision snapping, 8-point handles, and live CMS binding.',
        },
        styles: {
          desktop: {
            fontSize: 'clamp(16px, 1.4vw, 19px)',
            lineHeight: '1.6',
            color: '#4a6382',
            textAlign: 'center',
            maxWidth: '640px',
            fontFamily: MODERN_FONT_STACK,
            marginBottom: '40px',
          },
          tablet: {
            fontSize: '16px',
            marginBottom: '32px',
            maxWidth: '560px',
          },
          mobile: {
            fontSize: '15px',
            marginBottom: '28px',
            maxWidth: '340px',
          },
        },
      },
      {
        id: 'btn-cta',
        type: 'button',
        name: 'Call to Action',
        category: 'basics',
        props: {
          label: 'Explore CMS Collections',
          variant: 'primary',
          href: '#',
        },
        styles: {
          desktop: {
            paddingTop: '14px',
            paddingBottom: '14px',
            paddingLeft: '32px',
            paddingRight: '32px',
            borderRadius: '10px',
            backgroundColor: '#0b6bcb',
            color: '#ffffff',
            fontSize: '15px',
            lineHeight: '20px',
            fontWeight: '600',
            fontFamily: MODERN_FONT_STACK,
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(11, 107, 203, 0.25)',
          },
          tablet: {},
          mobile: {
            width: '100%',
            maxWidth: '300px',
          },
        },
      },
    ],
  },
  meta: {
    title: 'Visual Page',
    slug: 'visual-page',
    description: 'Designed visually with Aether Visual Page Builder.',
  },
};

function createTemplateAST(template: string, title: string, slug: string): PageJSONTree {
  const meta: PageMeta = { title, slug, description: `${title} description` };
  if (template === 'blank') {
    return {
      version: '1.0.0',
      meta,
      settings: { frame: { presetId: 'desktop-1440', width: 1440, height: 900, aspectRatio: '16:10' } },
      root: {
        id: genId('sec'),
        type: 'section',
        name: 'Empty Section',
        category: 'layout',
        props: { tag: 'section' },
        styles: {
          desktop: { width: '100%', minHeight: '600px', paddingTop: '64px', paddingBottom: '64px', paddingLeft: '32px', paddingRight: '32px', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
          mobile: { paddingTop: '32px', paddingBottom: '32px', paddingLeft: '16px', paddingRight: '16px' },
        },
        children: [
          {
            id: genId('txt'),
            type: 'text',
            name: 'Placeholder Text',
            category: 'basics',
            props: { text: `Start designing ${title} by adding elements.` },
            styles: { desktop: { fontSize: '15px', color: '#4a6382', textAlign: 'center' } },
          },
        ],
      },
    };
  }
  if (template === 'about') {
    return {
      version: '1.0.0',
      meta,
      settings: { frame: { presetId: 'desktop-1440', width: 1440, height: 900, aspectRatio: '16:10' } },
      root: {
        id: genId('sec'),
        type: 'section',
        name: 'About Section',
        category: 'layout',
        props: { tag: 'section' },
        styles: {
          desktop: { width: '100%', minHeight: '700px', paddingTop: '80px', paddingBottom: '80px', paddingLeft: '48px', paddingRight: '48px', backgroundColor: '#f4f9ff', display: 'flex', flexDirection: 'column', alignItems: 'center' },
          mobile: { paddingTop: '40px', paddingBottom: '40px', paddingLeft: '20px', paddingRight: '20px' },
        },
        children: [
          {
            id: genId('h1'),
            type: 'heading',
            name: 'About Heading',
            category: 'basics',
            props: { text: 'Our Mission & Story', level: 1 },
            styles: { desktop: { fontSize: '44px', fontWeight: '800', color: '#0a3d73', textAlign: 'center', marginBottom: '20px' } },
          },
          {
            id: genId('p'),
            type: 'text',
            name: 'Mission Text',
            category: 'basics',
            props: { text: 'We empower teams to build, iterate, and publish bespoke digital experiences with total design freedom.' },
            styles: { desktop: { fontSize: '18px', color: '#4a6382', textAlign: 'center', maxWidth: '40ch', lineHeight: '1.6' } },
          },
        ],
      },
    };
  }
  if (template === 'contact') {
    return {
      version: '1.0.0',
      meta,
      settings: { frame: { presetId: 'desktop-1440', width: 1440, height: 900, aspectRatio: '16:10' } },
      root: {
        id: genId('sec'),
        type: 'section',
        name: 'Contact Section',
        category: 'layout',
        props: { tag: 'section' },
        styles: {
          desktop: { width: '100%', minHeight: '700px', paddingTop: '80px', paddingBottom: '80px', paddingLeft: '48px', paddingRight: '48px', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center' },
          mobile: { paddingTop: '40px', paddingBottom: '40px', paddingLeft: '20px', paddingRight: '20px' },
        },
        children: [
          {
            id: genId('h1'),
            type: 'heading',
            name: 'Contact Heading',
            category: 'basics',
            props: { text: 'Get In Touch', level: 1 },
            styles: { desktop: { fontSize: '40px', fontWeight: '800', color: '#0a3d73', textAlign: 'center', marginBottom: '16px' } },
          },
          {
            id: genId('btn'),
            type: 'button',
            name: 'Contact Email CTA',
            category: 'basics',
            props: { label: 'hello@aethercms.com', variant: 'primary', href: 'mailto:hello@aethercms.com' },
            styles: { desktop: { paddingTop: '14px', paddingBottom: '14px', paddingLeft: '28px', paddingRight: '28px', backgroundColor: '#0b6bcb', color: '#ffffff', borderRadius: '10px', fontWeight: '600', fontSize: '15px' } },
          },
        ],
      },
    };
  }
  return {
    ...DEFAULT_TREE,
    meta,
  };
}

export const PageBuilderPage: React.FC = () => {
  const { pageId, siteId: routeSiteId } = useParams<{ pageId?: string; siteId?: string }>();
  const navigate = useNavigate();

  // Multi-page Site State
  const [currentSite, setCurrentSite] = useState<Site | null>(null);
  const [sitesList, setSitesList] = useState<Site[]>([]);
  const [pagesTree, setPagesTree] = useState<PageHierarchyNode[]>([]);
  const [siteBlocks, setSiteBlocks] = useState<SiteBlock[]>([]);
  const [isPublishSiteModalOpen, setIsPublishSiteModalOpen] = useState(false);

  const [currentBreakpoint, setCurrentBreakpoint] = useState<Breakpoint>('desktop');
  const [currentFrame, setCurrentFrame] = useState<FrameDimension>(() => {
    if (DEFAULT_TREE.settings?.frame) {
      const saved = DEFAULT_TREE.settings.frame;
      return (
        FRAME_PRESETS.find((p) => p.id === saved.presetId || (p.width === saved.width && p.height === saved.height)) || {
          id: saved.presetId || 'custom',
          name: `Custom (${saved.width}×${saved.height})`,
          width: saved.width,
          height: saved.height,
          aspectRatio: saved.aspectRatio || 'custom',
          category: saved.width >= 1024 ? 'desktop' : saved.width >= 768 ? 'tablet' : 'mobile',
        }
      );
    }
    return DEFAULT_FRAME;
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeDragItem, setActiveDragItem] = useState<{ type: string; name: string } | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [pageDbId, setPageDbId] = useState<string | null>(pageId || null);
  const [pageStatus, setPageStatus] = useState<PageStatus>('draft');
  const [uploadingPlaceholder, setUploadingPlaceholder] = useState<{
    id: string;
    name: string;
    percent: number;
    kind: 'image' | 'video';
  } | null>(null);

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Toast banner
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error'; link?: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success', link?: string) => {
    setToast({ message, type, link });
    setTimeout(() => setToast(null), 5000);
  };

  // Tree & History
  const [tree, setTree] = useState<PageJSONTree>(DEFAULT_TREE);
  const { pushState, undo, redo, canUndo, canRedo, resetHistory } = useBuilderHistory(DEFAULT_TREE);

  // Refresh site tree and shared layout blocks
  const refreshSiteData = useCallback(async (siteId: string) => {
    try {
      const [treeData, blocksData] = await Promise.all([
        siteApi.getSiteTree(siteId),
        siteApi.listSiteBlocks(siteId),
      ]);
      setPagesTree(treeData);
      setSiteBlocks(blocksData);
    } catch (err) {
      console.error('Failed to load site tree and blocks:', err);
    }
  }, []);

  // Initialize sites and set active site
  useEffect(() => {
    let cancelled = false;
    async function initSites() {
      try {
        let sites = await siteApi.listSites();
        if (cancelled) return;
        if (sites.length === 0) {
          try {
            const defaultSite = await siteApi.createSite({
              name: 'Main Website',
              slug: 'main',
              theme: {
                colors: { primary: '#0b6bcb', background: '#ffffff' },
                fonts: { heading: 'Inter, sans-serif' },
              },
            });
            sites = [defaultSite];
          } catch {
            // ignore
          }
        }
        setSitesList(sites);

        const active = routeSiteId
          ? sites.find((s) => s.id === routeSiteId) || sites[0] || null
          : sites[0] || null;

        setCurrentSite(active);

        if (active) {
          refreshSiteData(active.id);
        }
      } catch (err) {
        console.error('Failed to initialize sites:', err);
      }
    }
    initSites();
    return () => {
      cancelled = true;
    };
  }, [routeSiteId, refreshSiteData]);

  // Sync tree with history
  const updateTreeWithHistory = useCallback(
    (newTree: PageJSONTree) => {
      setTree(newTree);
      pushState(newTree);
    },
    [pushState]
  );

  // Frame Resolution Change & Persistence
  const handleFrameChange = useCallback(
    (newFrame: FrameDimension) => {
      setCurrentFrame(newFrame);
      setCurrentBreakpoint(newFrame.category);
      setTree((prev) => {
        const next: PageJSONTree = {
          ...prev,
          settings: {
            ...(prev.settings || {}),
            frame: {
              presetId: newFrame.id,
              width: newFrame.width,
              height: newFrame.height,
              aspectRatio: newFrame.aspectRatio,
            },
          },
        };
        pushState(next);
        return next;
      });
    },
    [pushState]
  );

  const handleUndo = useCallback(() => {
    const prev = undo();
    if (prev) setTree(prev);
  }, [undo]);

  const handleRedo = useCallback(() => {
    const next = redo();
    if (next) setTree(next);
  }, [redo]);

  // Load existing page from backend
  useEffect(() => {
    if (!pageId) return;
    const fetchPage = async () => {
      try {
        const res = await api.get(`/pages/${pageId}`);
        const data = res.data;
        if (data.json_tree) {
          setTree(data.json_tree);
          resetHistory(data.json_tree);
          if (data.json_tree.settings?.frame) {
            const saved = data.json_tree.settings.frame;
            const matched =
              FRAME_PRESETS.find(
                (p) => p.id === saved.presetId || (p.width === saved.width && p.height === saved.height)
              ) || {
                id: saved.presetId || 'custom',
                name: `Custom (${saved.width}×${saved.height})`,
                width: saved.width,
                height: saved.height,
                aspectRatio: saved.aspectRatio || 'custom',
                category: saved.width >= 1024 ? 'desktop' : saved.width >= 768 ? 'tablet' : 'mobile',
              };
            setCurrentFrame(matched);
            setCurrentBreakpoint(matched.category);
          }
        }
        setPageDbId(data.id);
        if (data.status) {
          setPageStatus(data.status);
        }
      } catch (err) {
        console.error('Failed to load page:', err);
      }
    };
    fetchPage();
  }, [pageId, resetHistory]);

  // Autosave
  const handleSaveApi = useCallback(
    async (payload: { title: string; slug: string; json_tree: PageJSONTree; seo_meta: PageMeta }) => {
      if (pageDbId && pageDbId !== 'new') {
        try {
          // Update existing page
          await api.put(`/pages/${pageDbId}`, {
            title: payload.title,
            slug: payload.slug,
            json_tree: payload.json_tree,
            seo_meta: payload.seo_meta,
            site_id: currentSite?.id || undefined,
          });
          return;
        } catch (err: any) {
          // If page record is missing on backend (404 or unhandled 404 from older server), fall through to POST to create it
          const isNotFound =
            err?.response?.status === 404 ||
            (err?.response?.status === 500 &&
              (String(err?.response?.data?.error).includes('404') ||
                String(err?.response?.data?.detail).toLowerCase().includes('not found')));
          if (!isNotFound) {
            throw err;
          }
        }
      }

      // Create new page record
      const res = await api.post('/pages', {
        title: payload.title,
        slug: payload.slug,
        status: 'draft',
        json_tree: payload.json_tree,
        seo_meta: payload.seo_meta,
        site_id: currentSite?.id || undefined,
        path: `/${payload.slug}`,
      });
      const created = res.data;
      setPageDbId(created.id);
      if (currentSite) {
        window.history.replaceState(null, '', `/admin/builder/sites/${currentSite.id}/pages/${created.id}`);
        refreshSiteData(currentSite.id);
      } else {
        window.history.replaceState(null, '', `/admin/builder/${created.id}`);
      }
    },
    [pageDbId, currentSite, refreshSiteData]
  );

  const { status: saveStatus, lastSavedAt, triggerSaveNow } = useAutosave({
    pageId: pageDbId || 'new',
    tree,
    title: tree.meta?.title || 'Untitled Page',
    slug: tree.meta?.slug || 'untitled',
    seoMeta: tree.meta || { title: 'Untitled', slug: 'untitled' },
    enabled: true,
    debounceMs: 2500,
    onSave: handleSaveApi,
  });

  // Breadcrumb parent page title calculation
  const parentPageTitle = useMemo(() => {
    const parentId = (tree.meta as any)?.parent_id;
    if (!parentId || !pagesTree || pagesTree.length === 0) return null;
    const flat = flattenPagesTree(pagesTree);
    const parent = flat.find((p) => p.id === parentId);
    return parent?.title || null;
  }, [tree.meta, pagesTree]);

  // Live page URL resolution for "Live Page" button
  const livePageUrl = useMemo(() => {
    if (currentSite?.slug) {
      const pagePath = (tree.meta as any)?.path;
      const cleanPath = pagePath === '/' ? '' : (pagePath || `/${tree.meta?.slug || ''}`);
      return `/s/${currentSite.slug}${cleanPath}`;
    }
    if (tree.meta?.slug) {
      return `/pages/${tree.meta.slug}`;
    }
    return null;
  }, [currentSite?.slug, tree.meta]);

  // Keyboard shortcut: Escape exits Preview Mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPreviewMode) {
        setIsPreviewMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewMode]);

  // Multi-page navigation & management handlers
  const handleSelectPage = useCallback(
    async (targetPageId: string) => {
      if (targetPageId === pageDbId) return;
      try {
        await triggerSaveNow();
      } catch (err) {
        console.warn('Autosave flush before page switch:', err);
      }
      if (currentSite) {
        navigate(`/admin/builder/sites/${currentSite.id}/pages/${targetPageId}`);
      } else {
        navigate(`/admin/builder/${targetPageId}`);
      }
    },
    [pageDbId, currentSite, navigate, triggerSaveNow]
  );

  const handleSelectSite = useCallback(
    async (targetSiteId: string) => {
      if (targetSiteId === currentSite?.id) return;
      try {
        await triggerSaveNow();
      } catch (err) {
        console.warn('Autosave flush before site switch:', err);
      }
      navigate(`/admin/builder/sites/${targetSiteId}`);
    },
    [currentSite, navigate, triggerSaveNow]
  );

  const handleCreatePage = useCallback(
    async (template: 'blank' | 'landing' | 'about' | 'contact') => {
      if (!currentSite) return;
      const count = (pagesTree?.length || 0) + 1;
      const title = template === 'blank' ? `Page ${count}` : `${template.charAt(0).toUpperCase() + template.slice(1)} Page`;
      const slug = `${template}-${count}-${Math.random().toString(36).substring(2, 6)}`;
      const path = count === 1 ? '/' : `/${slug}`;
      const templateTree = createTemplateAST(template, title, slug);

      try {
        const res = await api.post('/pages', {
          title,
          slug,
          site_id: currentSite.id,
          path,
          status: 'draft',
          is_home: count === 1,
          show_in_nav: true,
          json_tree: templateTree,
          seo_meta: { title, slug },
        });
        const created = res.data;
        showToast(`Created page "${title}"`);
        await refreshSiteData(currentSite.id);
        navigate(`/admin/builder/sites/${currentSite.id}/pages/${created.id}`);
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to create page', 'error');
      }
    },
    [currentSite, pagesTree, refreshSiteData, navigate]
  );

  const handleSetHomePage = useCallback(
    async (targetPageId: string) => {
      try {
        await api.put(`/pages/${targetPageId}`, {
          is_home: true,
          path: '/',
        });
        showToast('Set as Site Home page');
        if (currentSite) await refreshSiteData(currentSite.id);
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to set home page', 'error');
      }
    },
    [currentSite, refreshSiteData]
  );

  const handleToggleNav = useCallback(
    async (targetPageId: string, currentShow: boolean) => {
      try {
        await api.put(`/pages/${targetPageId}`, {
          show_in_nav: !currentShow,
        });
        showToast(currentShow ? 'Hidden from navigation' : 'Shown in navigation');
        if (currentSite) await refreshSiteData(currentSite.id);
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to update nav setting', 'error');
      }
    },
    [currentSite, refreshSiteData]
  );

  const handleMarkReady = useCallback(
    async (targetPageId: string, currentReady: boolean) => {
      const newStatus = currentReady ? 'draft' : 'ready';
      try {
        await api.put(`/pages/${targetPageId}`, {
          status: newStatus,
        });
        if (targetPageId === pageDbId) {
          setPageStatus(newStatus as PageStatus);
        }
        showToast(newStatus === 'ready' ? 'Marked as Ready for Site Publish' : 'Reverted to Draft');
        if (currentSite) await refreshSiteData(currentSite.id);
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to change page status', 'error');
      }
    },
    [pageDbId, currentSite, refreshSiteData]
  );

  const handleDuplicatePage = useCallback(
    async (targetPageId: string) => {
      try {
        const sourceRes = await api.get(`/pages/${targetPageId}`);
        const source = sourceRes.data;
        const newSlug = `${source.slug}-copy-${Math.random().toString(36).substring(2, 5)}`;
        const newTitle = `${source.title} (Copy)`;
        const newPath = `/${newSlug}`;

        const res = await api.post('/pages', {
          title: newTitle,
          slug: newSlug,
          site_id: currentSite?.id,
          path: newPath,
          status: 'draft',
          is_home: false,
          show_in_nav: source.show_in_nav ?? true,
          json_tree: source.json_tree,
          seo_meta: { title: newTitle, slug: newSlug },
        });
        showToast(`Duplicated "${source.title}"`);
        if (currentSite) {
          await refreshSiteData(currentSite.id);
          navigate(`/admin/builder/sites/${currentSite.id}/pages/${res.data.id}`);
        }
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to duplicate page', 'error');
      }
    },
    [currentSite, refreshSiteData, navigate]
  );

  const handleDeletePage = useCallback(
    async (targetPageId: string) => {
      if (!window.confirm('Are you sure you want to delete this page?')) return;
      try {
        await api.delete(`/pages/${targetPageId}`);
        showToast('Page deleted');
        if (currentSite) {
          await refreshSiteData(currentSite.id);
          if (targetPageId === pageDbId) {
            navigate(`/admin/builder/sites/${currentSite.id}`);
          }
        }
      } catch (err: any) {
        showToast(err.response?.data?.detail || 'Failed to delete page', 'error');
      }
    },
    [pageDbId, currentSite, refreshSiteData, navigate]
  );

  // Tree Helper Queries & Mutators
  const findNode = useCallback((root: ComponentNode, id: string): ComponentNode | null => {
    if (root.id === id) return root;
    if (root.children) {
      for (const child of root.children) {
        const found = findNode(child, id);
        if (found) return found;
      }
    }
    return null;
  }, []);

  const findParentNode = useCallback((root: ComponentNode, targetId: string): ComponentNode | null => {
    if (!root.children) return null;
    for (const child of root.children) {
      if (child.id === targetId) return root;
      const found = findParentNode(child, targetId);
      if (found) return found;
    }
    return null;
  }, []);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId || !tree.root) return null;
    return findNode(tree.root, selectedNodeId);
  }, [selectedNodeId, tree.root, findNode]);

  const mutateTree = useCallback(
    (mutator: (root: ComponentNode) => ComponentNode) => {
      if (!tree.root) return;
      const clonedRoot = structuredClone(tree.root);
      const updatedRoot = mutator(clonedRoot);
      const updatedTree: PageJSONTree = {
        ...tree,
        root: updatedRoot,
      };
      updateTreeWithHistory(updatedTree);
    },
    [tree, updateTreeWithHistory]
  );

  // Node operations
  const handleUpdateNodeProps = useCallback(
    (nodeId: string, newProps: Record<string, any>) => {
      mutateTree((root) => {
        const updateRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            return { ...n, props: { ...n.props, ...newProps } };
          }
          if (n.children) {
            return { ...n, children: n.children.map(updateRec) };
          }
          return n;
        };
        return updateRec(root);
      });
    },
    [mutateTree]
  );

  const handleUpdateNodeStyles = useCallback(
    (nodeId: string, newStyles: Record<string, any>) => {
      mutateTree((root) => {
        const updateRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            const currentBpStyles = n.styles?.[currentBreakpoint] || {};
            return {
              ...n,
              styles: {
                ...n.styles,
                [currentBreakpoint]: { ...currentBpStyles, ...newStyles },
              },
            };
          }
          if (n.children) {
            return { ...n, children: n.children.map(updateRec) };
          }
          return n;
        };
        return updateRec(root);
      });
    },
    [mutateTree, currentBreakpoint]
  );

  const handleUpdateNodeName = useCallback(
    (nodeId: string, name: string) => {
      mutateTree((root) => {
        const updateRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) return { ...n, name };
          if (n.children) return { ...n, children: n.children.map(updateRec) };
          return n;
        };
        return updateRec(root);
      });
    },
    [mutateTree]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (nodeId === tree.root?.id) return; // Prevent deleting root section
      mutateTree((root) => {
        const deleteRec = (n: ComponentNode): ComponentNode => {
          if (n.children) {
            return {
              ...n,
              children: n.children.filter((c) => c.id !== nodeId).map(deleteRec),
            };
          }
          return n;
        };
        return deleteRec(root);
      });
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [mutateTree, tree.root?.id, selectedNodeId]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      if (nodeId === tree.root?.id) return;
      mutateTree((root) => {
        const dupRec = (n: ComponentNode): ComponentNode => {
          if (n.children) {
            const index = n.children.findIndex((c) => c.id === nodeId);
            if (index !== -1) {
              const target = n.children[index];
              const clone = structuredClone(target);
              const regenerateIds = (item: ComponentNode) => {
                item.id = genId(item.type);
                if (item.children) item.children.forEach(regenerateIds);
              };
              regenerateIds(clone);
              clone.name = `${target.name || target.type} (Copy)`;
              const newChildren = [...n.children];
              newChildren.splice(index + 1, 0, clone);
              return { ...n, children: newChildren };
            }
            return { ...n, children: n.children.map(dupRec) };
          }
          return n;
        };
        return dupRec(root);
      });
    },
    [mutateTree, tree.root?.id]
  );

  const handleLayerChange = useCallback(
    (nodeId: string, direction: 'forward' | 'backward') => {
      mutateTree((root) => {
        const layerRec = (n: ComponentNode): ComponentNode => {
          if (n.children) {
            const idx = n.children.findIndex((c) => c.id === nodeId);
            if (idx !== -1) {
              const newChildren = [...n.children];
              if (direction === 'forward' && idx < newChildren.length - 1) {
                const temp = newChildren[idx];
                newChildren[idx] = newChildren[idx + 1];
                newChildren[idx + 1] = temp;
              } else if (direction === 'backward' && idx > 0) {
                const temp = newChildren[idx];
                newChildren[idx] = newChildren[idx - 1];
                newChildren[idx - 1] = temp;
              }
              return { ...n, children: newChildren };
            }
            return { ...n, children: n.children.map(layerRec) };
          }
          return n;
        };
        return layerRec(root);
      });
    },
    [mutateTree]
  );

  const lastAddRef = React.useRef<{ type: string; time: number }>({ type: '', time: 0 });

  // Add element from library with container validation & duplicate insertion suppression
  const handleAddElement = useCallback(
    (type: string, targetParentId?: string, insertIndex?: number) => {
      // 1. Debounce guard to prevent double-insertion from drop + click event race
      const now = Date.now();
      if (lastAddRef.current.type === type && now - lastAddRef.current.time < 350) {
        return;
      }
      lastAddRef.current = { type, time: now };

      const elementDef = ELEMENT_REGISTRY[type];
      if (!elementDef) return;

      const isLayout = isContainerElement(elementDef.type);
      const newNode: ComponentNode = {
        id: genId(type),
        type: elementDef.type,
        name: elementDef.name,
        category: elementDef.category,
        props: structuredClone(elementDef.defaultProps),
        styles: structuredClone(elementDef.defaultStyles),
        children: isLayout ? [] : undefined,
      };

      mutateTree((root) => {
        let parentId = targetParentId;
        let finalInsertIndex = insertIndex;

        // If targetParentId was not passed explicitly:
        if (!parentId && selectedNodeId) {
          const selected = findNode(root, selectedNodeId);
          if (selected && isContainerElement(selected.type)) {
            // Selected node is a container (section, container, columns, grid)
            parentId = selected.id;
          } else if (selected) {
            // Selected node is a leaf element: non-containers reject children, insert as sibling after selected
            const parent = findParentNode(root, selected.id);
            if (parent && isContainerElement(parent.type)) {
              parentId = parent.id;
              const idx = (parent.children || []).findIndex((c) => c.id === selected.id);
              if (idx !== -1) {
                finalInsertIndex = idx + 1;
              }
            }
          }
        }

        // Validate that parentId points to a container element
        if (!parentId) {
          parentId = root.id;
        } else {
          const targetNode = findNode(root, parentId);
          if (targetNode && !isContainerElement(targetNode.type)) {
            const parent = findParentNode(root, targetNode.id);
            if (parent && isContainerElement(parent.type)) {
              const idx = (parent.children || []).findIndex((c) => c.id === targetNode.id);
              parentId = parent.id;
              if (idx !== -1) finalInsertIndex = idx + 1;
            } else {
              parentId = root.id;
            }
          }
        }

        const addRec = (n: ComponentNode): ComponentNode => {
          if (n.id === parentId) {
            const currentChildren = [...(n.children || [])];
            if (
              finalInsertIndex !== undefined &&
              finalInsertIndex >= 0 &&
              finalInsertIndex <= currentChildren.length
            ) {
              currentChildren.splice(finalInsertIndex, 0, newNode);
            } else {
              currentChildren.push(newNode);
            }
            return {
              ...n,
              children: currentChildren,
            };
          }
          if (n.children) {
            return { ...n, children: n.children.map(addRec) };
          }
          return n;
        };
        return addRec(root);
      });

      setSelectedNodeId(newNode.id);
    },
    [mutateTree, selectedNodeId, findNode, findParentNode]
  );

  // Template insertion
  const handleAddTemplate = useCallback(
    (templateId: string) => {
      const tmpl = SECTION_TEMPLATES.find((t) => t.id === templateId);
      if (!tmpl) return;
      const newSection = tmpl.createNode();
      mutateTree((root) => {
        return {
          ...root,
          children: [...(root.children || []), newSection],
        };
      });
      setSelectedNodeId(newSection.id);
      showToast(`Added ${tmpl.name} template`);
    },
    [mutateTree]
  );

  // Insert media element (Image or Video) from upload or library
  const handleInsertMedia = useCallback(
    (type: 'image' | 'video', media: MediaItem, targetContainerId?: string) => {
      const isImg = type === 'image';
      const newNode: ComponentNode = {
        id: genId(isImg ? 'img' : 'vid'),
        type: isImg ? 'image' : 'video',
        name: media.filename || (isImg ? 'Uploaded Image' : 'Uploaded Video'),
        category: 'basics',
        props: isImg
          ? {
              src: media.url,
              alt: media.alt_text || media.filename || '',
              mediaId: media.id,
              width: media.width,
              height: media.height,
              blurhash: media.blurhash,
              variants: media.variants,
              objectFit: 'cover',
            }
          : {
              src: media.url,
              mediaId: media.id,
              poster: media.poster_url,
              controls: true,
              autoPlay: false,
              loop: false,
              preload: 'metadata',
              width: media.width,
              height: media.height,
              duration: media.duration_s,
            },
        styles: {
          desktop: {
            width: '100%',
            maxWidth: media.width ? `${Math.min(media.width, 960)}px` : '100%',
            aspectRatio: media.width && media.height ? `${media.width} / ${media.height}` : isImg ? 'auto' : '16 / 9',
            borderRadius: '12px',
          },
        },
      };

      mutateTree((root) => {
        let parentId = targetContainerId;
        if (!parentId && selectedNodeId) {
          const sel = findNode(root, selectedNodeId);
          if (sel && isContainerElement(sel.type)) {
            parentId = sel.id;
          } else if (sel) {
            const p = findParentNode(root, sel.id);
            if (p && isContainerElement(p.type)) parentId = p.id;
          }
        }
        if (!parentId) parentId = root.id;

        const addRec = (n: ComponentNode): ComponentNode => {
          if (n.id === parentId) {
            return { ...n, children: [...(n.children || []), newNode] };
          }
          if (n.children) return { ...n, children: n.children.map(addRec) };
          return n;
        };
        return addRec(root);
      });

      setSelectedNodeId(newNode.id);
      showToast(`Added ${media.filename || type} to page`);
    },
    [mutateTree, selectedNodeId, findNode, findParentNode]
  );

  // Desktop drop upload handler with 8px snapping
  const handleDropFiles = useCallback(
    async (files: FileList, targetContainerId?: string) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      const isVideo = file.type.startsWith('video/') || Boolean(file.name.match(/\.(mp4|webm)$/i));
      const isImage = file.type.startsWith('image/') || Boolean(file.name.match(/\.(jpg|jpeg|png|webp|avif|gif)$/i));

      if (!isImage && !isVideo) {
        showToast('Please upload an image (JPEG, PNG, WebP, AVIF, GIF) or video (MP4, WebM)', 'error');
        return;
      }

      const kind: 'image' | 'video' = isVideo ? 'video' : 'image';
      const placeholderId = genId('upload');
      setUploadingPlaceholder({
        id: placeholderId,
        name: file.name,
        percent: 0,
        kind,
      });

      try {
        const uploaded = await mediaApi.uploadMedia(file, {
          onProgress: (percent) => {
            setUploadingPlaceholder((prev) => (prev ? { ...prev, percent } : null));
          },
        });
        handleInsertMedia(kind, uploaded, targetContainerId);
      } catch (err: any) {
        showToast(err.response?.data?.detail || `Failed to upload ${file.name}`, 'error');
      } finally {
        setUploadingPlaceholder(null);
      }
    },
    [handleInsertMedia]
  );

  // Move element up or down among siblings
  const handleMoveNode = useCallback(
    (nodeId: string, direction: 'up' | 'down') => {
      if (nodeId === tree.root?.id) return;
      mutateTree((root) => {
        const moveRec = (n: ComponentNode): ComponentNode => {
          if (n.children) {
            const idx = n.children.findIndex((c) => c.id === nodeId);
            if (idx !== -1) {
              const newChildren = [...n.children];
              const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
              if (targetIdx >= 0 && targetIdx < newChildren.length) {
                const temp = newChildren[idx];
                newChildren[idx] = newChildren[targetIdx];
                newChildren[targetIdx] = temp;
              }
              return { ...n, children: newChildren };
            }
            return { ...n, children: n.children.map(moveRec) };
          }
          return n;
        };
        return moveRec(root);
      });
    },
    [mutateTree, tree.root?.id]
  );

  // Toggle node visibility
  const handleToggleVisibility = useCallback(
    (nodeId: string) => {
      mutateTree((root) => {
        const toggleRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            return { ...n, isHidden: !n.isHidden };
          }
          if (n.children) {
            return { ...n, children: n.children.map(toggleRec) };
          }
          return n;
        };
        return toggleRec(root);
      });
    },
    [mutateTree]
  );

  // Toggle node lock
  const handleToggleLock = useCallback(
    (nodeId: string) => {
      mutateTree((root) => {
        const toggleRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            return { ...n, isLocked: !n.isLocked };
          }
          if (n.children) {
            return { ...n, children: n.children.map(toggleRec) };
          }
          return n;
        };
        return toggleRec(root);
      });
    },
    [mutateTree]
  );

  // Reset responsive style overrides
  const handleResetBreakpointStyle = useCallback(
    (nodeId: string, styleKey: string) => {
      if (currentBreakpoint === 'desktop') return;
      mutateTree((root) => {
        const resetRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            const bpStyles = { ...(n.styles?.[currentBreakpoint] || {}) } as Record<string, any>;
            delete bpStyles[styleKey];
            return {
              ...n,
              styles: {
                ...n.styles,
                [currentBreakpoint]: bpStyles,
              },
            };
          }
          if (n.children) return { ...n, children: n.children.map(resetRec) };
          return n;
        };
        return resetRec(root);
      });
    },
    [mutateTree, currentBreakpoint]
  );

  const handleResetBreakpointStyles = useCallback(
    (nodeId: string) => {
      if (currentBreakpoint === 'desktop') return;
      mutateTree((root) => {
        const resetRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            return {
              ...n,
              styles: {
                ...n.styles,
                [currentBreakpoint]: {},
              },
            };
          }
          if (n.children) return { ...n, children: n.children.map(resetRec) };
          return n;
        };
        return resetRec(root);
      });
    },
    [mutateTree, currentBreakpoint]
  );

  // Arrow key nudging
  const handleNudgeNode = useCallback(
    (
      nodeId: string,
      direction: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
      step: number
    ) => {
      mutateTree((root) => {
        const nudgeRec = (n: ComponentNode): ComponentNode => {
          if (n.id === nodeId) {
            const bpStyles = { ...(n.styles?.[currentBreakpoint] || {}) };
            if (bpStyles.position === 'absolute') {
              const currentLeft = parseFloat(String(bpStyles.left || '0')) || 0;
              const currentTop = parseFloat(String(bpStyles.top || '0')) || 0;
              if (direction === 'ArrowLeft') bpStyles.left = `${currentLeft - step}px`;
              if (direction === 'ArrowRight') bpStyles.left = `${currentLeft + step}px`;
              if (direction === 'ArrowUp') bpStyles.top = `${currentTop - step}px`;
              if (direction === 'ArrowDown') bpStyles.top = `${currentTop + step}px`;
            } else {
              const currentMarginTop = parseFloat(String(bpStyles.marginTop || '0')) || 0;
              const currentMarginLeft = parseFloat(String(bpStyles.marginLeft || '0')) || 0;
              if (direction === 'ArrowUp') bpStyles.marginTop = `${currentMarginTop - step}px`;
              if (direction === 'ArrowDown') bpStyles.marginTop = `${currentMarginTop + step}px`;
              if (direction === 'ArrowLeft') bpStyles.marginLeft = `${currentMarginLeft - step}px`;
              if (direction === 'ArrowRight') bpStyles.marginLeft = `${currentMarginLeft + step}px`;
            }
            return {
              ...n,
              styles: {
                ...n.styles,
                [currentBreakpoint]: bpStyles,
              },
            };
          }
          if (n.children) return { ...n, children: n.children.map(nudgeRec) };
          return n;
        };
        return nudgeRec(root);
      });
    },
    [mutateTree, currentBreakpoint]
  );

  // Internal clipboard for Copy & Paste
  const clipboardRef = React.useRef<ComponentNode | null>(null);

  const handlePasteNode = useCallback(() => {
    if (!clipboardRef.current) return;
    const clone = structuredClone(clipboardRef.current);
    const regenerateIds = (item: ComponentNode) => {
      item.id = genId(item.type);
      if (item.children) item.children.forEach(regenerateIds);
    };
    regenerateIds(clone);
    clone.name = `${clone.name || clone.type} (Copy)`;

    mutateTree((root) => {
      let parentId = tree.root?.id;
      let insertIdx: number | undefined = undefined;

      if (selectedNodeId) {
        const selected = findNode(root, selectedNodeId);
        if (selected && isContainerElement(selected.type)) {
          parentId = selected.id;
        } else if (selected) {
          const parent = findParentNode(root, selected.id);
          if (parent && isContainerElement(parent.type)) {
            parentId = parent.id;
            const idx = (parent.children || []).findIndex((c) => c.id === selected.id);
            if (idx !== -1) insertIdx = idx + 1;
          }
        }
      }

      const pasteRec = (n: ComponentNode): ComponentNode => {
        if (n.id === parentId) {
          const children = [...(n.children || [])];
          if (insertIdx !== undefined) {
            children.splice(insertIdx, 0, clone);
          } else {
            children.push(clone);
          }
          return { ...n, children };
        }
        if (n.children) {
          return { ...n, children: n.children.map(pasteRec) };
        }
        return n;
      };
      return pasteRec(root);
    });

    setSelectedNodeId(clone.id);
    showToast(`Pasted "${clone.name || clone.type}"`);
  }, [mutateTree, tree.root?.id, selectedNodeId, findNode, findParentNode]);

  // Warn if navigating away with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStatus === 'unsaved' || saveStatus === 'saving') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  // Page Meta Update
  const handleUpdatePageMeta = useCallback(
    (updated: Partial<PageMeta>) => {
      const newMeta: PageMeta = {
        ...tree.meta,
        title: updated.title ?? tree.meta.title,
        slug: updated.slug ?? tree.meta.slug,
        description: updated.description ?? tree.meta.description,
        ogImage: updated.ogImage ?? tree.meta.ogImage,
      };
      const updatedTree: PageJSONTree = {
        ...tree,
        meta: newMeta,
      };
      updateTreeWithHistory(updatedTree);
    },
    [tree, updateTreeWithHistory]
  );

  // Publish live
  const handlePublish = async () => {
    try {
      await triggerSaveNow();
      if (!pageDbId) return;
      const res = await api.post(`/pages/${pageDbId}/publish`);
      setPageStatus(res.data?.status || 'published');
      const slug = tree.meta?.slug || 'page';
      showToast(
        `Page published live successfully! Access at /pages/${slug}`,
        'success',
        `/pages/${slug}`
      );
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to publish page.', 'error');
    }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore inside text inputs
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedNodeId) handleDuplicateNode(selectedNodeId);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedNode) {
          e.preventDefault();
          clipboardRef.current = structuredClone(selectedNode);
          showToast(`Copied "${selectedNode.name || selectedNode.type}" to clipboard`);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current) {
          e.preventDefault();
          handlePasteNode();
        }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (selectedNodeId && selectedNodeId !== tree.root?.id) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          handleNudgeNode(selectedNodeId, e.key as any, step);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId && selectedNodeId !== tree.root?.id) {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        }
      } else if (e.key === 'Escape') {
        setSelectedNodeId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedNodeId,
    selectedNode,
    handleUndo,
    handleRedo,
    handleDuplicateNode,
    handleDeleteNode,
    handlePasteNode,
    handleNudgeNode,
    tree.root?.id,
  ]);

  // Clipboard paste listener: handles pasting images from desktop/clipboard (Ctrl+V)
  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && ['INPUT', 'TEXTAREA'].includes(activeEl.tagName)) {
        return;
      }

      if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith('image/')) {
          e.preventDefault();
          handleDropFiles(e.clipboardData.files);
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [handleDropFiles]);

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const handleDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current;
    if (data?.type) {
      setActiveDragItem({ type: data.type, name: data.name || data.type });
    }
  };

  const handleDragEnd = (e: DragEndEvent) => {
    const { over, active } = e;
    setActiveDragItem(null);
    if (!over) return;

    const draggedType = active.data.current?.type;
    if (!draggedType) return;

    if (draggedType.startsWith('template_')) {
      const templateId = draggedType.replace('template_', '');
      handleAddTemplate(templateId);
      return;
    }

    const overData = over.data?.current;
    const overId = String(over.id);

    if (overId === 'builder-canvas-root') {
      handleAddElement(draggedType, tree.root?.id);
    } else if (overData?.nodeId) {
      if (overData.acceptsChildren) {
        // Dropped directly onto a valid container (Section, Container, Columns, Grid)
        handleAddElement(draggedType, overData.nodeId);
      } else {
        // Dropped onto a leaf element: non-containers reject children, insert as sibling in parent container
        if (tree.root) {
          const parent = findParentNode(tree.root, overData.nodeId);
          if (parent && isContainerElement(parent.type)) {
            const idx = (parent.children || []).findIndex((c) => c.id === overData.nodeId);
            handleAddElement(draggedType, parent.id, idx !== -1 ? idx + 1 : undefined);
          } else {
            handleAddElement(draggedType, tree.root.id);
          }
        }
      }
    }
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#f4f9ff]">
        {/* Top Navigation Bar */}
        <BuilderTopBar
          pageTitle={tree.meta?.title || 'Untitled Page'}
          onTitleChange={(title) => handleUpdatePageMeta({ title })}
          currentSite={currentSite}
          parentPageTitle={parentPageTitle}
          livePageUrl={livePageUrl}
          onOpenPublishSite={() => setIsPublishSiteModalOpen(true)}
          activeBreakpoint={currentBreakpoint}
          onBreakpointChange={setCurrentBreakpoint}
          activeFrame={currentFrame}
          onFrameChange={handleFrameChange}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          isPreviewMode={isPreviewMode}
          onTogglePreview={() => setIsPreviewMode(!isPreviewMode)}
          saveStatus={saveStatus}
          lastSavedAt={lastSavedAt}
          pageStatus={pageStatus}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenHistory={() => setIsHistoryOpen(true)}
          onOpenCollections={() => setIsCollectionsOpen(true)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          onSaveDraft={triggerSaveNow}
          onPublish={handlePublish}
          onBackToCMS={() => navigate('/admin')}
        />

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom duration-200">
            <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-xs font-medium ${
              toast.type === 'success'
                ? 'bg-[#ffffff] text-[#0a3d73] border-[#cfe3f7]'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}>
              {toast.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-500" />
              )}
              <span>{toast.message}</span>
              {toast.link && (
                <a
                  href={toast.link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 font-semibold text-[#0b6bcb] hover:underline ml-1"
                >
                  View Live <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Main Workspace Body */}
        {isPreviewMode ? (
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="bg-[#0a3d73] text-white px-4 py-2 flex items-center justify-between text-xs font-medium shadow-md shrink-0 select-none z-20">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold">Interactive Site Preview</span>
                <span className="text-[#93c5fd] hidden sm:inline">
                  — Click buttons and navigation links to browse your draft pages inside the canvas frame
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewMode(false)}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
              >
                Exit Preview (Esc)
              </button>
            </div>
            <div className="flex-1 overflow-auto">
              <PageRenderer
                page={tree}
                currentBreakpoint={currentBreakpoint}
                isPreview={true}
                pagesTree={pagesTree}
                siteSlug={currentSite?.slug}
                currentPageId={pageDbId || undefined}
                currentPagePath={(tree.meta as any)?.path || `/${tree.meta?.slug || ''}`}
                onNavigatePage={handleSelectPage}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Left Sidebar: Element Library & Layers */}
            {tree.root && (
              <ElementLibrary
                rootNode={tree.root}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onAddElement={(type) => handleAddElement(type)}
                onAddTemplate={handleAddTemplate}
                onMoveNode={handleMoveNode}
                onToggleVisibility={handleToggleVisibility}
                onToggleLock={handleToggleLock}
                onInsertMedia={handleInsertMedia}
                currentSite={currentSite}
                sitesList={sitesList}
                activePageId={pageDbId}
                pagesTree={pagesTree}
                onSelectPage={handleSelectPage}
                onSelectSite={handleSelectSite}
                onCreatePage={handleCreatePage}
                onSetHomePage={handleSetHomePage}
                onToggleNav={handleToggleNav}
                onMarkReady={handleMarkReady}
                onDuplicatePage={handleDuplicatePage}
                onDeletePage={handleDeletePage}
                onOpenPageSettings={() => setIsSettingsOpen(true)}
              />
            )}

            {/* Center Canvas */}
            <div className="flex-1 flex flex-col overflow-hidden relative">
              <BuilderCanvas
                page={tree}
                currentBreakpoint={currentBreakpoint}
                currentFrame={currentFrame}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onUpdateNodeStyles={handleUpdateNodeStyles}
                onDuplicateNode={handleDuplicateNode}
                onDeleteNode={handleDeleteNode}
                onLayerChange={handleLayerChange}
                onAddSection={() => handleAddElement('section')}
                onDropFiles={handleDropFiles}
                uploadingPlaceholder={uploadingPlaceholder}
                headerBlock={siteBlocks.find((b) => b.block_type === 'header' || b.name.toLowerCase().includes('header')) || null}
                footerBlock={siteBlocks.find((b) => b.block_type === 'footer' || b.name.toLowerCase().includes('footer')) || null}
                isPreview={false}
                onCtrlClickPage={handleSelectPage}
                pagesTree={pagesTree}
                siteSlug={currentSite?.slug}
                currentPageId={pageDbId || undefined}
                currentPagePath={(tree.meta as any)?.path || `/${tree.meta?.slug || ''}`}
                onNavigatePage={handleSelectPage}
              />
            </div>

            {/* Right Sidebar: Properties & Dynamic Binding */}
            <PropertiesPanel
              selectedNode={selectedNode}
              currentBreakpoint={currentBreakpoint}
              pageMeta={tree.meta || { title: '', slug: '' }}
              pagesTree={pagesTree}
              rootNode={tree.root}
              siteId={currentSite?.id || null}
              siteSlug={currentSite?.slug || ''}
              onMoveToSite={() => setIsSettingsOpen(true)}
              onCreateSite={() => {
                navigate('/admin');
              }}
              onUpdateNodeProps={handleUpdateNodeProps}
              onUpdateNodeStyles={handleUpdateNodeStyles}
              onUpdateNodeName={handleUpdateNodeName}
              onUpdatePageMeta={handleUpdatePageMeta}
              onDuplicateNode={handleDuplicateNode}
              onDeleteNode={handleDeleteNode}
              onResetBreakpointStyle={handleResetBreakpointStyle}
              onResetBreakpointStyles={handleResetBreakpointStyles}
            />
          </div>
        )}

        {/* Drag Overlay Ghost */}
        <DragOverlay>
          {activeDragItem && (
            <div className="px-3 py-2 rounded-lg bg-[#ffffff] border-2 border-[#0b6bcb] shadow-xl text-xs font-semibold text-[#0a3d73] flex items-center gap-2 cursor-grabbing pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-[#0b6bcb]" />
              <span>{activeDragItem.name}</span>
            </div>
          )}
        </DragOverlay>

        {/* Modals */}
        <PageSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          meta={tree.meta || { title: 'Untitled', slug: 'untitled' }}
          onSave={handleUpdatePageMeta}
        />

        <PageHistoryModal
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          pageId={pageDbId}
          onRestore={(rev) => {
            updateTreeWithHistory(rev.json_tree);
            showToast(`Restored version v${rev.revision_number}`);
          }}
        />

        <CollectionsManagerModal
          isOpen={isCollectionsOpen}
          onClose={() => setIsCollectionsOpen(false)}
        />

        <ShortcutsModal
          isOpen={isShortcutsOpen}
          onClose={() => setIsShortcutsOpen(false)}
        />

        <PrepublishReviewModal
          isOpen={isPublishSiteModalOpen}
          onClose={() => setIsPublishSiteModalOpen(false)}
          site={currentSite}
          activePageId={pageDbId}
          onPublishSuccess={(relNum) => {
            showToast(`Site published successfully (Release #${relNum})!`);
            if (currentSite) refreshSiteData(currentSite.id);
          }}
        />
      </div>
    </DndContext>
  );
};
export default PageBuilderPage;

