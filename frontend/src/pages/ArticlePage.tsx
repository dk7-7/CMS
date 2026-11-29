import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { PublicArticle, TocItem } from '../types/article';
import { isVisualPageItem } from '../lib/contentUtils';
import { ArticleHeader } from '../components/article/ArticleHeader';
import { ArticleHero } from '../components/article/ArticleHero';
import { TableOfContents } from '../components/article/TableOfContents';
import { MarkdownRenderer } from '../components/article/MarkdownRenderer';
import { HtmlWebpageViewer } from '../components/article/HtmlWebpageViewer';
import { ShareBar } from '../components/article/ShareBar';
import { RelatedArticles } from '../components/article/RelatedArticles';
import { ArticleSeo } from '../components/article/ArticleSeo';
import { NotFoundFriendly } from '../components/article/NotFoundFriendly';

// Skeletons while fetching
const ArticleSkeleton: React.FC = () => (
  <div className="max-w-[720px] mx-auto w-full space-y-6 animate-pulse py-8">
    <div className="h-6 w-24 bg-[#cfe3f7] dark:bg-[#0d2747] rounded-full" />
    <div className="h-10 w-4/5 bg-[#cfe3f7] dark:bg-[#0d2747] rounded-lg" />
    <div className="h-5 w-3/5 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
    <div className="h-4 w-40 bg-[#cfe3f7] dark:bg-[#0d2747] rounded mt-4" />
    <div className="h-64 w-full bg-[#cfe3f7] dark:bg-[#0d2747] rounded-xl my-8" />
    <div className="space-y-4 pt-4">
      <div className="h-4 w-full bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
      <div className="h-4 w-full bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
      <div className="h-4 w-5/6 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
    </div>
  </div>
);

export const ArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<PublicArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  // TOC and Scroll-Spy State
  const [tocHeadings, setTocHeadings] = useState<TocItem[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    const fetchArticle = async () => {
      if (!slug) {
        setErrorStatus(404);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorStatus(null);

      try {
        // First attempt fetching by slug or id
        const res = await api.get(`/content/${slug}`);
        if (isMounted) {
          if (res.data && res.data.status === 'published') {
            setArticle(res.data);
          } else {
            // Not published
            setErrorStatus(404);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          console.warn('Article fetch error:', err.response?.status);
          setErrorStatus(err.response?.status || 404);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchArticle();
    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Handle TOC extraction from renderer
  const handleHeadingsExtracted = useCallback((headings: TocItem[]) => {
    setTocHeadings(headings);
    if (headings.length > 0) {
      setActiveHeadingId(headings[0].id);
    }
  }, []);

  // Scroll-spy observer for active heading
  useEffect(() => {
    if (tocHeadings.length === 0) return;

    const handleScroll = () => {
      const headingElements = tocHeadings
        .map((h) => document.getElementById(h.id))
        .filter(Boolean) as HTMLElement[];

      const scrollPosition = window.scrollY + 120; // top offset

      for (let i = headingElements.length - 1; i >= 0; i--) {
        const el = headingElements[i];
        if (el.offsetTop <= scrollPosition) {
          setActiveHeadingId(el.id);
          return;
        }
      }

      if (headingElements.length > 0) {
        setActiveHeadingId(headingElements[0].id);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [tocHeadings]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4f9ff] dark:bg-[#07182e] text-[#0a3d73] dark:text-[#e8f3ff] transition-colors">
        <ArticleHeader showBackLink={true} />
        <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 w-full">
          <ArticleSkeleton />
        </main>
      </div>
    );
  }

  if (errorStatus || !article) {
    return <NotFoundFriendly />;
  }

  // If this item is a visual page, route directly to the visual page viewer
  if (isVisualPageItem(article)) {
    return <Navigate to={`/pages/${article.slug || slug}`} replace />;
  }

  const isHtmlArticle =
    article.content_type === 'html' ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<!doctype html') ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<html') ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<!-- aether:content_type=html -->');

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f9ff] dark:bg-[#07182e] text-[#0a3d73] dark:text-[#e8f3ff] transition-colors selection:bg-[#bae6fd] dark:selection:bg-[#0b2545]">
      <ArticleSeo article={article} />
      <ArticleHeader showBackLink={true} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12" id="main-content">
        {isHtmlArticle ? (
          <div className="w-full space-y-6">
            <ArticleHero article={article} />
            <HtmlWebpageViewer article={article} />
            <ShareBar article={article} />
            <RelatedArticles article={article} />
          </div>
        ) : (
          <div className="flex justify-center gap-10 lg:gap-14">
            {/* Main Reading Column (Max 720px for optimal typography line-length) */}
            <article className="max-w-[720px] w-full min-w-0">
              {/* 1. Article Hero */}
              <ArticleHero article={article} />

              {/* 2. Mobile Table of Contents (Hidden on desktop) */}
              <TableOfContents items={tocHeadings} activeId={activeHeadingId} variant="mobile" />

              {/* 3. Markdown Body Text */}
              <MarkdownRenderer
                content={article.body_md || article.body || ''}
                articleTitle={article.title}
                onHeadingsExtracted={handleHeadingsExtracted}
              />

              {/* 4. Share Actions & Raw Markdown Link */}
              <ShareBar article={article} />

              {/* 5. Footer: Tags, Prev/Next, Related Articles */}
              <RelatedArticles article={article} />
            </article>

            {/* Dedicated Navigation Sidebar (Sticky on Desktop) */}
            {tocHeadings.length > 0 && (
              <TableOfContents items={tocHeadings} activeId={activeHeadingId} variant="sidebar" />
            )}
          </div>
        )}
      </main>
    </div>
  );
};
export default ArticlePage;
