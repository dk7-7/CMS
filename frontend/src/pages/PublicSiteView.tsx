import React, { useEffect, useState, useMemo, useTransition } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { siteApi } from '../lib/siteApi';
import { ElementRenderer } from '../components/builder/renderer/ElementRenderer';
import type { PublicPathResolutionResponse, SiteBlock, PageHierarchyNode } from '../types/site';
import type { PageJSONTree } from '../types/builder';
import { Loader2, ArrowLeft, Globe, AlertTriangle } from 'lucide-react';

export const PublicSiteView: React.FC = () => {
  const { siteSlug, '*': wildcardPath } = useParams<{ siteSlug: string; '*': string }>();
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const [resolution, setResolution] = useState<PublicPathResolutionResponse | null>(null);
  const [pagesTree, setPagesTree] = useState<PageHierarchyNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Normalize path from wildcard
  const currentPath = useMemo(() => {
    let p = wildcardPath || '';
    if (!p.startsWith('/')) p = '/' + p;
    // Strip trailing slash unless it's root
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p;
  }, [wildcardPath]);

  // Resolve path from backend
  useEffect(() => {
    if (!siteSlug) return;
    let cancelled = false;

    async function resolve() {
      try {
        setLoading(true);
        setError(null);
        const data = await siteApi.resolvePublicPath(siteSlug!, currentPath);
        if (cancelled) return;

        // Handle Redirects
        if (data.redirect_to) {
          if (data.redirect_to.startsWith('http://') || data.redirect_to.startsWith('https://')) {
            window.location.replace(data.redirect_to);
          } else {
            startTransition(() => {
              navigate(data.redirect_to!, { replace: true });
            });
          }
          return;
        }

        setResolution(data);

        // Fetch site page tree for navigation links and navbar active state
        if (data.site?.id) {
          try {
            const tree = await siteApi.getSiteTree(data.site.id);
            if (!cancelled) setPagesTree(tree);
          } catch {
            // ignore
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.response?.data?.detail || 'Failed to resolve site page');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    resolve();
    return () => {
      cancelled = true;
    };
  }, [siteSlug, currentPath, navigate]);

  const parsedTree: PageJSONTree | null = useMemo(() => {
    if (!resolution?.page?.json_tree) return null;
    if (typeof resolution.page.json_tree === 'string') {
      try {
        return JSON.parse(resolution.page.json_tree);
      } catch {
        return null;
      }
    }
    return resolution.page.json_tree as PageJSONTree;
  }, [resolution?.page?.json_tree]);

  if (loading && !resolution) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f9ff]">
        <div className="flex items-center gap-2 text-sm text-[#0b6bcb]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading {siteSlug}...</span>
        </div>
      </div>
    );
  }

  if (error || resolution?.is_404 || !resolution?.page || !parsedTree) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f9ff] p-4 text-center">
        <div className="max-w-md w-full bg-white p-8 rounded-xl border border-[#cfe3f7] shadow-sm space-y-4">
          <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-2xl text-[#0a3d73] font-semibold">Page Not Found</h1>
          <p className="text-xs text-[#4a6382] leading-relaxed">
            The path <code className="bg-[#e6f2ff] px-1.5 py-0.5 rounded text-[#0b6bcb] font-mono">{currentPath}</code> does not exist on site <span className="font-semibold">{siteSlug}</span> or has not been published yet.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              to={`/s/${siteSlug}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b6bcb] text-white text-xs font-semibold hover:bg-[#0a3d73] transition"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Site Home</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e6f2ff] text-[#0b6bcb] border border-[#cfe3f7] text-xs font-semibold hover:bg-[#d5e8ff] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>CMS Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const meta = parsedTree.meta || {
    title: resolution.page.title,
    slug: resolution.page.slug,
  };

  // Extract shared blocks
  const headerBlock = resolution.blocks.find(
    (b: SiteBlock) => b.block_type === 'header' || b.name.toLowerCase().includes('header')
  );
  const footerBlock = resolution.blocks.find(
    (b: SiteBlock) => b.block_type === 'footer' || b.name.toLowerCase().includes('footer')
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0a3d73]">
      <Helmet>
        <title>{meta.title || resolution.page.title}</title>
        {meta.description && <meta name="description" content={meta.description} />}
        {meta.ogImage && <meta property="og:image" content={meta.ogImage} />}
        <link rel="canonical" href={meta.canonicalUrl || window.location.href} />
        {(meta as any).noindex && <meta name="robots" content="noindex, nofollow" />}

        {/* Layer 1: Site Theme Tokens */}
        {resolution.theme_css && (
          <style id="ae-theme-tokens">{resolution.theme_css}</style>
        )}

        {/* Layer 2: Shared Block Styles */}
        {resolution.blocks.map((block: SiteBlock) => (
          block.compiled_css ? (
            <style key={`ae-block-${block.id}`} id={`ae-block-${block.id}`}>
              {block.compiled_css}
            </style>
          ) : null
        ))}

        {/* Layer 3: Page-Specific Scoped Styles */}
        {resolution.page.compiled_css && (
          <style id={`ae-page-${resolution.page.id}`}>{resolution.page.compiled_css}</style>
        )}
      </Helmet>

      {/* Global Navigation Header (if not opted out) */}
      {headerBlock && headerBlock.json_tree?.root && (
        <header className="w-full shrink-0 z-40">
          <ElementRenderer
            node={headerBlock.json_tree.root}
            currentBreakpoint="desktop"
            mode="public"
            pagesTree={pagesTree}
            siteSlug={siteSlug}
            currentPageId={resolution.page?.id}
            currentPagePath={currentPath}
          />
        </header>
      )}

      {/* Main Page Document Tree */}
      <main className="flex-1 w-full flex flex-col">
        {parsedTree.root ? (
          <ElementRenderer
            node={parsedTree.root}
            currentBreakpoint="desktop"
            mode="public"
            pagesTree={pagesTree}
            siteSlug={siteSlug}
            currentPageId={resolution.page?.id}
            currentPagePath={currentPath}
          />
        ) : (
          <div className="p-12 text-center text-xs text-[#4a6382]">
            This page has no content.
          </div>
        )}
      </main>

      {/* Global Footer (if not opted out) */}
      {footerBlock && footerBlock.json_tree?.root && (
        <footer className="w-full shrink-0 z-40 mt-auto">
          <ElementRenderer
            node={footerBlock.json_tree.root}
            currentBreakpoint="desktop"
            mode="public"
            pagesTree={pagesTree}
            siteSlug={siteSlug}
            currentPageId={resolution.page?.id}
            currentPagePath={currentPath}
          />
        </footer>
      )}
    </div>
  );
};

export default PublicSiteView;
