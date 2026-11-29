import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { Check, Copy } from 'lucide-react';
import type { TocItem } from '../../types/article';

interface MarkdownRendererProps {
  content: string;
  articleTitle?: string;
  onHeadingsExtracted?: (headings: TocItem[]) => void;
}

// Helper to slugify heading text for anchor IDs
function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

// Code block with copy button
const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy code:', e);
    }
  };

  return (
    <div className="relative my-6 rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66] bg-[#f4f9ff] dark:bg-[#07182e] overflow-hidden not-prose">
      <div className="flex items-center justify-between px-4 py-1.5 border-b border-[#cfe3f7] dark:border-[#1d3d66] bg-[#e6f2ff] dark:bg-[#0a3d73] text-[11px] font-mono text-[#4a6382] dark:text-[#bae6fd]">
        <span>{language || 'text'}</span>
        <button
          onClick={handleCopy}
          type="button"
          aria-label="Copy code to clipboard"
          className="flex items-center gap-1 hover:text-[#0a3d73] dark:hover:text-[#e8f3ff] transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-sans">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span className="font-sans">Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono overflow-x-auto text-[#0a3d73] dark:text-[#e8f3ff] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  articleTitle,
  onHeadingsExtracted,
}) => {
  // 1. Filter out redundant top-level H1 if it repeats the articleTitle
  let processedContent = content;
  if (articleTitle) {
    const normTitle = articleTitle.trim().toLowerCase();
    const lines = content.split('\n');
    const firstNonEmptyIndex = lines.findIndex((l) => l.trim().length > 0);
    if (firstNonEmptyIndex !== -1) {
      const firstLine = lines[firstNonEmptyIndex].trim();
      if (firstLine.startsWith('# ')) {
        const h1Text = firstLine.replace(/^#\s+/, '').trim().toLowerCase();
        // If titles match or closely resemble, strip the duplicate markdown H1
        if (h1Text === normTitle || normTitle.includes(h1Text) || h1Text.includes(normTitle)) {
          lines.splice(firstNonEmptyIndex, 1);
          processedContent = lines.join('\n');
        }
      }
    }
  }

  // 2. Extract TOC headings
  useEffect(() => {
    if (!onHeadingsExtracted) return;
    const headingLines = processedContent.split('\n');
    const extracted: TocItem[] = [];
    const seenSlugs = new Set<string>();

    for (const line of headingLines) {
      const match = line.match(/^(#{2,3})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const rawText = match[2].trim();
        let slug = slugifyHeading(rawText);
        if (!slug) slug = `heading-${extracted.length + 1}`;
        if (seenSlugs.has(slug)) {
          slug = `${slug}-${extracted.length + 1}`;
        }
        seenSlugs.add(slug);
        extracted.push({ id: slug, text: rawText, level });
      }
    }

    onHeadingsExtracted(extracted);
  }, [processedContent, onHeadingsExtracted]);

  return (
    <div className="font-serif-reading text-[18px] sm:text-[19px] leading-[1.75] text-[#0a3d73] dark:text-[#e8f3ff] space-y-6">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          // Suppress top-level H1 inside article body if any remaining
          h1: ({ children }) => (
            <h2 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff] mt-8 mb-4 pt-4 border-t border-[#cfe3f7] dark:border-[#1d3d66]">
              {children}
            </h2>
          ),
          h2: ({ children }) => {
            const text = String(children);
            const id = slugifyHeading(text);
            return (
              <h2
                id={id}
                className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#0a3d73] dark:text-[#e8f3ff] mt-10 mb-4 pt-4 border-t border-[#cfe3f7] dark:border-[#1d3d66] scroll-mt-20 group flex items-center justify-between"
              >
                <span>{children}</span>
                <a
                  href={`#${id}`}
                  aria-label="Direct link to heading"
                  className="opacity-0 group-hover:opacity-100 text-xs font-mono text-[#0b6bcb] transition ml-2 no-print"
                >
                  #
                </a>
              </h2>
            );
          },
          h3: ({ children }) => {
            const text = String(children);
            const id = slugifyHeading(text);
            return (
              <h3
                id={id}
                className="font-serif text-xl sm:text-2xl font-medium text-[#3d2f28] dark:text-[#e8f3ff] mt-8 mb-3 scroll-mt-20 group flex items-center justify-between"
              >
                <span>{children}</span>
                <a
                  href={`#${id}`}
                  aria-label="Direct link to heading"
                  className="opacity-0 group-hover:opacity-100 text-xs font-mono text-[#0b6bcb] transition ml-2 no-print"
                >
                  #
                </a>
              </h3>
            );
          },
          p: ({ children }) => (
            <p className="mb-6 leading-[1.75] text-[#0a3d73] dark:text-[#f0e7dd]">{children}</p>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-6 pl-5 py-1 border-l-2 border-[#0b6bcb] dark:border-[#38bdf8] text-[#4a6382] dark:text-[#bae6fd] italic font-serif">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-6 mb-6 space-y-2 marker:text-[#0b6bcb] dark:marker:text-[#38bdf8]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 mb-6 space-y-2 marker:font-mono marker:text-[#0b6bcb] dark:marker:text-[#38bdf8]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-1 leading-relaxed">{children}</li>,
          hr: () => (
            <hr className="my-8 border-t border-[#cfe3f7] dark:border-[#1d3d66]" />
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0b6bcb] dark:text-[#38bdf8] underline decoration-[#c9b7aa] dark:decoration-[#69584d] underline-offset-4 hover:decoration-[#0b6bcb] dark:hover:decoration-[#38bdf8] transition"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-8 overflow-x-auto rounded-lg border border-[#cfe3f7] dark:border-[#1d3d66]">
              <table className="w-full text-left text-sm font-sans border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#e6f2ff] dark:bg-[#0a3d73] text-[#3d2e24] dark:text-[#e8f3ff] font-medium border-b border-[#cfe3f7] dark:border-[#1d3d66]">
              {children}
            </thead>
          ),
          th: ({ children }) => <th className="p-3 text-xs uppercase tracking-wider">{children}</th>,
          td: ({ children }) => (
            <td className="p-3 border-b border-[#cfe3f7] dark:border-[#1d3d66] text-xs">
              {children}
            </td>
          ),
          img: ({ src, alt }) => (
            <figure className="my-8">
              <img
                src={src}
                alt={alt || ''}
                className="w-full rounded-xl border border-[#cfe3f7] dark:border-[#1d3d66] object-cover"
                loading="lazy"
              />
              {alt && (
                <figcaption className="mt-2 text-center text-xs text-[#4a6382] dark:text-[#4a6382] italic font-sans">
                  {alt}
                </figcaption>
              )}
            </figure>
          ),
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || '');
            const isBlock = match || String(children).includes('\n');
            if (isBlock) {
              return (
                <CodeBlock
                  language={match ? match[1] : undefined}
                  code={String(children).replace(/\n$/, '')}
                />
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded bg-[#f5eee7] dark:bg-[#0a3d73] text-[#0b6bcb] dark:text-[#38bdf8] font-mono text-[0.88em] border border-[#cfe3f7] dark:border-[#0b2545]">
                {children}
              </code>
            );
          },
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
};
