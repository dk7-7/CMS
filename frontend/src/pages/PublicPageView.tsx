import { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { api } from '../lib/api';
import { PageRenderer } from '../components/builder/renderer/PageRenderer';
import type { PageItem, PageJSONTree } from '../types/builder';
import { Loader2, ArrowLeft } from 'lucide-react';

export default function PublicPageView() {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState<PageItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchPage() {
      if (!slug) return;
      try {
        setLoading(true);
        setError(null);
        const res = await api.get(`/pages/slug/${slug}`);
        setPage(res.data);
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Page not found');
      } finally {
        setLoading(false);
      }
    }
    fetchPage();
  }, [slug]);

  const parsedTree: PageJSONTree | null = useMemo(() => {
    if (!page?.json_tree) return null;
    if (typeof page.json_tree === 'string') {
      try {
        return JSON.parse(page.json_tree);
      } catch (e) {
        console.error('Failed to parse page json_tree string:', e);
        return null;
      }
    }
    return page.json_tree as PageJSONTree;
  }, [page?.json_tree]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f9ff]">
        <div className="flex items-center gap-2 text-sm text-[#0b6bcb]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading published page...</span>
        </div>
      </div>
    );
  }

  if (error || !page || !parsedTree) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f9ff] p-4 text-center">
        <div className="max-w-md w-full bg-white p-8 rounded-xl border border-[#cfe3f7] shadow-2xs space-y-4">
          <h1 className="font-serif text-2xl text-[#0a3d73] font-semibold">Page Not Found</h1>
          <p className="text-xs text-[#4a6382] leading-relaxed">
            The page <code className="bg-[#e6f2ff] px-1.5 py-0.5 rounded text-[#0b6bcb]">/{slug}</code> does not exist or has not been published yet.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              to="/articles"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e6f2ff] text-[#0b6bcb] border border-[#cfe3f7] text-xs font-semibold hover:bg-[#d5e8ff] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Articles</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b6bcb] text-white text-xs font-semibold hover:bg-[#0956a8] transition"
            >
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const meta = parsedTree.meta || {
    title: page.title,
    slug: page.slug,
  };

  return (
    <>
      <Helmet>
        <title>{meta.title || page.title}</title>
        {meta.description && <meta name="description" content={meta.description} />}
        {meta.ogImage && <meta property="og:image" content={meta.ogImage} />}
        {meta.canonicalUrl && <link rel="canonical" href={meta.canonicalUrl} />}
        {page.compiled_css && (
          <style id="aether-page-styles">{page.compiled_css}</style>
        )}
      </Helmet>

      {/* Editorial Top Navigation Header */}
      <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#cfe3f7] shadow-2xs transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between">
          <Link
            to="/articles"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0a3d73] hover:text-[#0b6bcb] transition group"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            <span>All Articles</span>
          </Link>

          <Link to="/" className="flex items-center gap-2 font-serif text-sm font-semibold text-[#0a3d73] tracking-tight">
            <span>AetherCMS</span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#0b6bcb] px-1.5 py-0.5 rounded bg-[#e6f2ff] border border-[#cfe3f7]">
              Publication
            </span>
          </Link>

          <Link
            to="/admin"
            className="text-xs font-mono font-medium text-[#4a6382] hover:text-[#0b6bcb] transition"
          >
            Dashboard →
          </Link>
        </div>
      </header>

      <main className="w-full min-h-[calc(100vh-48px)]">
        <PageRenderer page={parsedTree} isPreview={true} />
      </main>
    </>
  );
}
