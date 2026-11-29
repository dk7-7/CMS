import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileText, Share2 } from 'lucide-react';
import type { PublicArticle } from '../../types/article';

interface ShareBarProps {
  article: PublicArticle;
}

export const ShareBar: React.FC<ShareBarProps> = ({ article }) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
  const rawMarkdownUrl = `http://127.0.0.1:8000/api/v1/content/${article.id}?format=md`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      const md = article.body_md || article.body || '';
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const shareOnX = () => {
    const text = encodeURIComponent(`"${article.title}" on AetherCMS`);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(currentUrl)}`, '_blank');
  };

  const shareOnLinkedIn = () => {
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentUrl)}`, '_blank');
  };

  const shareOnWhatsApp = () => {
    const text = encodeURIComponent(`${article.title} - ${currentUrl}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="py-6 border-y border-[#cfe3f7] dark:border-[#1d3d66] my-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs no-print">
      {/* Social shares */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[#4a6382] dark:text-[#4a6382] font-medium flex items-center gap-1.5 mr-1">
          <Share2 className="w-3.5 h-3.5 text-[#0b6bcb] dark:text-[#38bdf8]" />
          Share:
        </span>

        {/* Copy Link button */}
        <button
          onClick={handleCopyLink}
          type="button"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#0b6bcb] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition flex items-center gap-1.5 cursor-pointer"
        >
          {copiedLink ? (
            <>
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Link Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-[#0b6bcb] dark:text-[#38bdf8]" />
              <span>Copy Link</span>
            </>
          )}
        </button>

        {/* X / Twitter */}
        <button
          onClick={shareOnX}
          type="button"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer font-medium"
        >
          X
        </button>

        {/* LinkedIn */}
        <button
          onClick={shareOnLinkedIn}
          type="button"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer font-medium"
        >
          LinkedIn
        </button>

        {/* WhatsApp */}
        <button
          onClick={shareOnWhatsApp}
          type="button"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#0a3d73] dark:text-[#e8f3ff] hover:bg-[#e6f2ff] dark:hover:bg-[#0d2747] transition cursor-pointer font-medium"
        >
          WhatsApp
        </button>
      </div>

      {/* Markdown Export & View Raw Link */}
      <div className="flex items-center gap-2 self-end sm:self-auto font-mono text-[11px]">
        <button
          onClick={handleCopyMarkdown}
          type="button"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#0b2545] bg-[#f4f9ff] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] hover:bg-[#e6f2ff] dark:hover:bg-[#1d3d66] transition flex items-center gap-1.5 cursor-pointer"
        >
          {copiedMd ? (
            <>
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400">Markdown Copied</span>
            </>
          ) : (
            <>
              <FileText className="w-3 h-3" />
              <span>Copy .md</span>
            </>
          )}
        </button>

        <a
          href={rawMarkdownUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#ffffff] dark:bg-[#0d2747] text-[#4a6382] dark:text-[#bae6fd] hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition flex items-center gap-1"
        >
          <span>View raw (.md)</span>
          <ArrowUpRight className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};
