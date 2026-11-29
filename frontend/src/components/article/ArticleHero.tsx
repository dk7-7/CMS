import React from 'react';
import { Calendar, Clock, Sparkles, User, Code2 } from 'lucide-react';
import type { PublicArticle } from '../../types/article';

interface ArticleHeroProps {
  article: PublicArticle;
}

export const ArticleHero: React.FC<ArticleHeroProps> = ({ article }) => {
  const isHtml =
    article.content_type === 'html' ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<!doctype html') ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<html') ||
    (article.body_md || article.body || '').trim().toLowerCase().startsWith('<!-- aether:content_type=html -->');

  const publishedDate = article.published_at
    ? new Date(article.published_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : new Date(article.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

  return (
    <header className="mb-8 md:mb-12">
      {/* Category & AI Provenance Chips */}
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        {article.category ? (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e6f2ff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] border border-[#cfe3f7] dark:border-[#1d3d66]">
            {article.category.name}
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e6f2ff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#38bdf8] border border-[#cfe3f7] dark:border-[#1d3d66]">
            Editorial
          </span>
        )}

        {article.created_by_agent && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono text-[#0891b2] dark:text-[#38bdf8] bg-[#e6f2ff] dark:bg-[#0d2747] border border-[#cfe3f7] dark:border-[#1d3d66]">
            <Sparkles className="w-3 h-3 text-[#0891b2] dark:text-[#38bdf8]" />
            AI-Assisted Draft
          </span>
        )}

        {isHtml && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 font-semibold">
            <Code2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            HTML Webpage
          </span>
        )}
      </div>

      {/* Main Title (H1) */}
      <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-normal tracking-tight text-[#0a3d73] dark:text-[#e8f3ff] leading-[1.2] mb-4 md:mb-6">
        {article.title}
      </h1>

      {/* Summary / Excerpt Lead Paragraph */}
      {article.summary && (
        <p className="text-base sm:text-lg md:text-xl text-[#4a6382] dark:text-[#bae6fd] leading-relaxed mb-6 font-serif-reading italic">
          {article.summary}
        </p>
      )}

      {/* Author & Publication Meta Row */}
      <div className="flex flex-wrap items-center gap-y-3 gap-x-6 py-4 border-y border-[#cfe3f7] dark:border-[#1d3d66] text-xs text-[#4a6382] dark:text-[#bae6fd]">
        {/* Author info */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#bae6fd] dark:bg-[#0b2545] flex items-center justify-center text-[#0b6bcb] dark:text-[#38bdf8]">
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="font-medium text-[#0a3d73] dark:text-[#e8f3ff]">
            {article.author?.full_name || 'Editorial Contributor'}
          </span>
        </div>

        {/* Published Date */}
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#4a6382] dark:text-[#4a6382]" />
          <time dateTime={article.published_at || article.created_at}>{publishedDate}</time>
        </div>

        {/* Reading Time */}
        <div className="flex items-center gap-1.5 font-mono">
          <Clock className="w-3.5 h-3.5 text-[#4a6382] dark:text-[#4a6382]" />
          <span>{article.reading_time_minutes} min read</span>
        </div>
      </div>

      {/* Optional Featured Image */}
      {article.featured_image?.url && (
        <div className="mt-6 md:mt-8 rounded-xl overflow-hidden border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#e6f2ff] dark:bg-[#0d2747]">
          <img
            src={article.featured_image.url}
            alt={article.featured_image.ai_description || article.title}
            className="w-full max-h-[460px] object-cover"
            loading="lazy"
          />
          {article.featured_image.ai_description && (
            <p className="px-4 py-2 text-[11px] text-[#4a6382] dark:text-[#4a6382] italic text-center border-t border-[#cfe3f7] dark:border-[#1d3d66]">
              {article.featured_image.ai_description}
            </p>
          )}
        </div>
      )}
    </header>
  );
};
