import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, BookOpen, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import type { PublicArticle } from '../../types/article';
import { getContentPublicUrl, isVisualPageItem, cleanContentSummary } from '../../lib/contentUtils';

export const LandingLatestArticles: React.FC = () => {
  const [articles, setArticles] = useState<PublicArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/content?status=published')
      .then((res) => {
        if (isMounted) {
          const list = (res.data || []) as PublicArticle[];
          // Take latest 3
          setArticles(list.slice(0, 3));
        }
      })
      .catch((err) => {
        console.warn('Could not fetch latest articles for preview:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Recent';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Recent';
    }
  };

  return (
    <section className="py-20 md:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-14">
        <div>
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] px-2.5 py-1 rounded bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#0b2545]">
            From The Publication
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#0a3d73] dark:text-[#e8f3ff] font-normal tracking-tight mt-3">
            Latest Articles
          </h2>
          <p className="text-sm text-[#4a6382] dark:text-[#bae6fd] mt-1">
            Thoughtful essays and editorial pieces verified and authorized by human editors.
          </p>
        </div>

        <Link
          to="/articles"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#0b6bcb] dark:text-[#38bdf8] hover:underline cursor-pointer shrink-0 group"
        >
          <span>View all articles</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-6 space-y-4 animate-pulse"
            >
              <div className="h-4 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded w-1/4"></div>
              <div className="h-6 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded w-3/4"></div>
              <div className="space-y-2">
                <div className="h-3 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded"></div>
                <div className="h-3 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded w-5/6"></div>
              </div>
              <div className="pt-4 border-t border-[#cfe3f7] dark:border-[#0a3d73] flex justify-between">
                <div className="h-3 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded w-1/3"></div>
                <div className="h-3 bg-[#cfe3f7] dark:bg-[#0a3d73] rounded w-1/4"></div>
              </div>
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        /* Empty State */
        <div className="text-center py-16 px-4 rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] max-w-xl mx-auto space-y-3">
          <BookOpen className="w-8 h-8 text-[#4a6382] mx-auto" />
          <h3 className="font-serif text-lg font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
            No published articles yet
          </h3>
          <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] leading-relaxed">
            New essays and stories are currently in review. Check back shortly or log in to the editorial dashboard to draft stories.
          </p>
        </div>
      ) : (
        /* 3 Article Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((art) => {
            const isVisual = isVisualPageItem(art);
            const destinationUrl = getContentPublicUrl(art);
            const displaySummary = cleanContentSummary(art.summary);

            return (
              <Link
                key={art.id}
                to={destinationUrl}
                className="group rounded-2xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] p-6 shadow-sm hover:shadow-md hover:border-[#cfe3f7] dark:hover:border-[#0b2545] transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Category & AI / Visual Page Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] font-medium">
                      {isVisual ? 'Visual Page' : (art.category?.name || 'Editorial')}
                    </span>
                    {isVisual ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#0b6bcb] dark:text-[#38bdf8] bg-[#bae6fd] dark:bg-[#0a3d73] px-1.5 py-0.5 rounded border border-[#bae6fd] dark:border-[#0b2545]">
                        <Sparkles className="w-3 h-3 text-[#0b6bcb] dark:text-[#38bdf8]" />
                        <span>Visual Page</span>
                      </span>
                    ) : art.created_by_agent ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#0b6bcb] dark:text-[#38bdf8] bg-[#bae6fd] dark:bg-[#0a3d73] px-1.5 py-0.5 rounded border border-[#bae6fd] dark:border-[#0b2545]">
                        <Sparkles className="w-3 h-3 text-[#0b6bcb] dark:text-[#38bdf8]" />
                        <span>AI-Assisted</span>
                      </span>
                    ) : null}
                  </div>

                  {/* Title */}
                  <h3 className="font-serif text-lg font-medium text-[#0a3d73] dark:text-[#e8f3ff] group-hover:text-[#0b6bcb] dark:group-hover:text-[#38bdf8] transition-colors leading-snug line-clamp-2">
                    {art.title}
                  </h3>

                  {/* Excerpt */}
                  {displaySummary && (
                    <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] leading-relaxed line-clamp-3">
                      {displaySummary}
                    </p>
                  )}
                </div>

              {/* Card Footer: Metadata */}
              <div className="pt-4 mt-4 border-t border-[#cfe3f7] dark:border-[#0a3d73] flex items-center justify-between text-[11px] text-[#4a6382] dark:text-[#4a6382] font-mono">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" />
                  <span>{formatDate(art.published_at || art.created_at)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  <span>{art.reading_time_minutes ? `${art.reading_time_minutes} min` : '2 min read'}</span>
                </div>
              </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
};
