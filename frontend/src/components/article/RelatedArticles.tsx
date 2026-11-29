import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Tag } from 'lucide-react';
import type { PublicArticle } from '../../types/article';
import { getContentPublicUrl, cleanContentSummary } from '../../lib/contentUtils';

interface RelatedArticlesProps {
  article: PublicArticle;
}

export const RelatedArticles: React.FC<RelatedArticlesProps> = ({ article }) => {
  const hasTags = article.tags && article.tags.length > 0;
  const hasPrevNext = article.prev_article || article.next_article;
  const hasRelated = article.related_articles && article.related_articles.length > 0;

  if (!hasTags && !hasPrevNext && !hasRelated) {
    return null;
  }

  return (
    <footer className="mt-12 pt-8 border-t border-[#cfe3f7] dark:border-[#1d3d66] space-y-10 no-print">
      {/* 1. Tags */}
      {hasTags && (
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <Tag className="w-3.5 h-3.5 text-[#4a6382] dark:text-[#4a6382]" />
          <span className="text-[#4a6382] dark:text-[#4a6382] font-medium mr-1">Tags:</span>
          {article.tags!.map((tag) => (
            <span
              key={tag.id}
              className="px-2.5 py-1 rounded-md bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#1d3d66] text-[#0b6bcb] dark:text-[#38bdf8] text-[11px] font-mono"
            >
              #{tag.name}
            </span>
          ))}
        </div>
      )}

      {/* 2. Previous / Next Article Navigation */}
      {hasPrevNext && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {article.prev_article ? (
            <Link
              to={getContentPublicUrl(article.prev_article)}
              className="p-4 rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] hover:bg-[#f4f9ff] dark:hover:bg-[#0d2747] transition flex flex-col justify-between group shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[#4a6382] dark:text-[#4a6382] font-medium mb-1">
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1 text-[#0b6bcb] dark:text-[#38bdf8]" />
                <span>Previous Story</span>
              </div>
              <h4 className="font-serif text-sm font-medium text-[#0a3d73] dark:text-[#e8f3ff] line-clamp-2 leading-snug">
                {article.prev_article.title}
              </h4>
            </Link>
          ) : (
            <div />
          )}

          {article.next_article && (
            <Link
              to={getContentPublicUrl(article.next_article)}
              className="p-4 rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] hover:bg-[#f4f9ff] dark:hover:bg-[#0d2747] transition flex flex-col justify-between text-right group shadow-2xs"
            >
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-[#4a6382] dark:text-[#4a6382] font-medium mb-1">
                <span>Next Story</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 text-[#0b6bcb] dark:text-[#38bdf8]" />
              </div>
              <h4 className="font-serif text-sm font-medium text-[#0a3d73] dark:text-[#e8f3ff] line-clamp-2 leading-snug">
                {article.next_article.title}
              </h4>
            </Link>
          )}
        </div>
      )}

      {/* 3. Related Articles */}
      {hasRelated && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0b6bcb] dark:text-[#38bdf8]" />
            <h3 className="font-serif text-base font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
              Related Reading
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {article.related_articles!.map((item) => (
              <Link
                key={item.id}
                to={getContentPublicUrl(item)}
                className="p-4 rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] hover:border-[#cfe3f7] dark:hover:border-[#69584d] transition group flex flex-col justify-between shadow-2xs"
              >
                <div>
                  {item.category && (
                    <span className="text-[10px] uppercase font-mono tracking-wider text-[#0b6bcb] dark:text-[#38bdf8] block mb-1">
                      {item.category.name}
                    </span>
                  )}
                  <h4 className="font-serif text-sm font-medium text-[#0a3d73] dark:text-[#e8f3ff] group-hover:text-[#0b6bcb] dark:group-hover:text-[#38bdf8] transition line-clamp-2 leading-snug mb-2">
                    {item.title}
                  </h4>
                  {item.summary && (
                    <p className="text-xs text-[#4a6382] dark:text-[#bae6fd] line-clamp-2 leading-relaxed">
                      {cleanContentSummary(item.summary)}
                    </p>
                  )}
                </div>
                {item.published_at && (
                  <span className="text-[10px] text-[#4a6382] dark:text-[#4a6382] font-mono mt-3 block">
                    {new Date(item.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </footer>
  );
};
