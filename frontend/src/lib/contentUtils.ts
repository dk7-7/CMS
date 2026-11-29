/**
 * Utility functions for detecting and routing visual pages vs editorial articles.
 */

export interface ContentLikeItem {
  id?: string;
  slug?: string;
  content_type?: string | null;
  summary?: string | null;
  body_md?: string | null;
  body?: string | null;
}

/**
 * Detects whether a content item is an Aether Visual Page Builder page.
 */
export function isVisualPageItem(item?: ContentLikeItem | null): boolean {
  if (!item) return false;
  if (item.content_type === 'page' || item.content_type === 'builder') return true;
  if (typeof item.summary === 'string' && item.summary.startsWith('[builder]')) return true;
  
  const content = (item.body_md || item.body || '').trim();
  if (content.startsWith('{"version"') || content.startsWith('{"root"')) return true;
  if (content.includes('"root-section"') || (content.includes('"version":') && content.includes('"root":'))) {
    return true;
  }
  return false;
}

/**
 * Returns the correct public reader URL for any content item:
 * - Visual Pages route to /pages/:slug
 * - Standard / Markdown / HTML articles route to /articles/:slug
 */
export function getContentPublicUrl(item?: ContentLikeItem | null): string {
  if (!item) return '/';
  const slugOrId = item.slug || item.id || '';
  return isVisualPageItem(item) ? `/pages/${slugOrId}` : `/articles/${slugOrId}`;
}

/**
 * Strips internal builder metadata prefixes (like '[builder]') from user-facing summaries.
 */
export function cleanContentSummary(summary?: string | null): string {
  if (!summary) return '';
  return summary.replace(/^\[builder\]\s*/i, '').trim();
}
