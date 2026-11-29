import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Search, Sparkles, User, FileCode } from 'lucide-react';
import { api } from '../lib/api';
import type { PublicArticle } from '../types/article';
import { ArticleHeader } from '../components/article/ArticleHeader';
import { getContentPublicUrl, isVisualPageItem, cleanContentSummary } from '../lib/contentUtils';

export const ArticlesListPage: React.FC = () => {
  const [articles, setArticles] = useState<PublicArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    const fetchPublishedArticles = async () => {
      try {
        setLoading(true);
        // GET /content without auth returns only published content
        const res = await api.get('/content?status=published');
        setArticles(res.data || []);
      } catch (err) {
        console.error('Failed to load published articles:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchPublishedArticles();
  }, []);

  // Compute unique categories
  const categories = Array.from(
    new Set(
      articles
        .map((a) => a.category?.name)
        .filter((c): c is string => Boolean(c))
    )
  );

  // Filtered articles
  const filteredArticles = articles.filter((article) => {
    const matchesSearch =
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (article.summary && article.summary.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory =
      selectedCategory === 'all' ||
      (article.category && article.category.name === selectedCategory);

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f9ff] dark:bg-[#07182e] text-[#0a3d73] dark:text-[#e8f3ff] transition-colors selection:bg-[#bae6fd] dark:selection:bg-[#0b2545]">
      <Helmet>
        <title>AetherCMS | Editorial Publication</title>
        <meta
          name="description"
          content="Explore thoughtful essays, technical architecture breakdowns, and editorial stories from AetherCMS."
        />
        <link rel="canonical" href="http://127.0.0.1:5173/articles" />
      </Helmet>

      <ArticleHeader showBackLink={false} />

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16 w-full" id="main-content">
        {/* Publication Masthead */}
        <div className="max-w-2xl mb-10 md:mb-14">
          <span className="text-xs font-mono uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] block mb-2">
            The Aether Journal
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff] leading-tight">
            Architectural Restraint & Editorial Craft
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
            Thoughtful essays, system design notes, and editorial pieces written by human editors and collaborative AI agents.
          </p>
        </div>

        {/* Search & Category Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#cfe3f7] dark:border-[#1d3d66]">
          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-full transition cursor-pointer font-medium whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e]'
                  : 'bg-[#ffffff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#1d3d66] text-[#4a6382] dark:text-[#bae6fd] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747]'
              }`}
            >
              All Topics
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full transition cursor-pointer font-medium whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#0b6bcb] dark:bg-[#38bdf8] text-white dark:text-[#07182e]'
                    : 'bg-[#ffffff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#1d3d66] text-[#4a6382] dark:text-[#bae6fd] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#4a6382] dark:text-[#4a6382] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search essays..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-xs text-[#0a3d73] dark:text-[#e8f3ff] placeholder:text-[#4a6382] dark:placeholder:text-[#4a6382] focus:outline-none focus:ring-1 focus:ring-[#0b6bcb] dark:focus:ring-[#38bdf8]"
            />
          </div>
        </div>

        {/* Loading Skeletons */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-6 rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] space-y-4 animate-pulse"
              >
                <div className="h-4 w-20 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                <div className="h-6 w-4/5 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                <div className="h-4 w-full bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                <div className="h-4 w-3/4 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                <div className="pt-4 border-t border-[#cfe3f7] dark:border-[#1d3d66] flex justify-between">
                  <div className="h-3 w-20 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                  <div className="h-3 w-16 bg-[#cfe3f7] dark:bg-[#0d2747] rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Articles Grid */}
        {!loading && filteredArticles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((article) => {
              const dateStr = article.published_at
                ? new Date(article.published_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : new Date(article.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

              const isHtml =
                article.content_type === 'html' ||
                (article.body_md || article.body || '').trim().toLowerCase().startsWith('<!doctype html') ||
                (article.body_md || article.body || '').trim().toLowerCase().startsWith('<html');

              const isVisualPage = isVisualPageItem(article);
              const destinationUrl = getContentPublicUrl(article);
              const displaySummary = cleanContentSummary(article.summary);

              return (
                <Link
                  key={article.id}
                  to={destinationUrl}
                  className="p-6 rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] hover:border-[#cfe3f7] dark:hover:border-[#69584d] hover:shadow-md transition-all flex flex-col justify-between group shadow-2xs"
                >
                  <div>
                    {/* Header: Category & AI / HTML / Visual Page tag */}
                    <div className="flex items-center justify-between mb-3 text-xs">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] font-medium">
                        {isVisualPage ? 'Visual Page' : (article.category?.name || 'Editorial')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isVisualPage && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#0b6bcb] dark:text-[#38bdf8] bg-[#e6f2ff] dark:bg-[#0d2747] px-2 py-0.5 rounded border border-[#cfe3f7] dark:border-[#1d3d66] font-mono font-medium">
                            <Sparkles className="w-3 h-3 text-[#0b6bcb] dark:text-[#38bdf8]" />
                            Visual Page
                          </span>
                        )}
                        {!isVisualPage && isHtml && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-mono">
                            <FileCode className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            HTML
                          </span>
                        )}
                        {!isVisualPage && article.created_by_agent && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#0891b2] dark:text-[#38bdf8] bg-[#e6f2ff] dark:bg-[#0d2747] px-1.5 py-0.5 rounded border border-[#cfe3f7] dark:border-[#1d3d66] font-mono">
                            <Sparkles className="w-3 h-3 text-[#0891b2] dark:text-[#38bdf8]" />
                            AI Draft
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title */}
                    <h2 className="font-serif text-lg font-medium text-[#0a3d73] dark:text-[#e8f3ff] group-hover:text-[#0b6bcb] dark:group-hover:text-[#38bdf8] transition leading-snug mb-3">
                      {article.title}
                    </h2>

                    {/* Excerpt */}
                    {displaySummary && (
                      <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] line-clamp-3 leading-relaxed">
                        {displaySummary}
                      </p>
                    )}
                  </div>

                  {/* Card Footer: Author, Date, Reading time */}
                  <div className="pt-5 mt-6 border-t border-[#cfe3f7] dark:border-[#1d3d66] flex items-center justify-between text-[11px] text-[#4a6382] dark:text-[#4a6382]">
                    <div className="flex items-center gap-1.5 truncate max-w-[140px]">
                      <User className="w-3 h-3 text-[#0b6bcb] dark:text-[#38bdf8]" />
                      <span className="truncate">{article.author?.full_name || 'Contributor'}</span>
                    </div>

                    <div className="flex items-center gap-3 font-mono shrink-0">
                      <span>{dateStr}</span>
                      <span>·</span>
                      <span>{article.reading_time_minutes}m</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Empty Search Result */}
        {!loading && filteredArticles.length === 0 && (
          <div className="p-12 text-center border border-[#cfe3f7] dark:border-[#1d3d66] rounded-2xl bg-[#ffffff] dark:bg-[#0d2747] max-w-md mx-auto space-y-3">
            <h3 className="font-serif text-lg text-[#0a3d73] dark:text-[#e8f3ff]">No stories found</h3>
            <p className="text-xs text-[#4a6382] dark:text-[#bae6fd]">
              Try adjusting your search query or selecting another topic.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="text-xs text-[#0b6bcb] dark:text-[#38bdf8] underline font-medium cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
export default ArticlesListPage;
