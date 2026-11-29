/**
 * Link Resolution & Validation Engine for Aether CMS.
 * Handles internal page references, section anchors, external URLs,
 * active-page highlighting, and broken link detection.
 */

import type { LinkDestination, ComponentNode } from '../types/builder';
import type { PageHierarchyNode } from '../types/site';

/**
 * Validates and sanitizes link URIs, permitting only safe schemes.
 * Rejects javascript:, vbscript:, and data: URLs.
 */
export function sanitizeUri(rawUri?: string | null): string {
  if (!rawUri) return '#';
  const trimmed = rawUri.trim();

  // Allow hash anchors and root-relative paths
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed;
  }

  // Safe protocols: http, https, mailto, tel
  if (/^(https?|mailto|tel):/i.test(trimmed)) {
    return trimmed;
  }

  // Block unsafe execution vectors
  return '#';
}

/**
 * Recursively flattens a page hierarchy tree into an array.
 */
export function flattenPagesTree(nodes: PageHierarchyNode[] = []): PageHierarchyNode[] {
  const result: PageHierarchyNode[] = [];
  function recurse(list: PageHierarchyNode[]) {
    for (const node of list) {
      result.push(node);
      if (node.children && node.children.length > 0) {
        recurse(node.children);
      }
    }
  }
  recurse(nodes);
  return result;
}

export interface ResolveLinkOptions {
  pages?: PageHierarchyNode[];
  siteSlug?: string;
  mode?: 'builder' | 'preview' | 'public';
  currentPagePath?: string;
}

export type LinkStatus = 'ok' | 'draft' | 'missing' | 'external' | 'empty';

export interface ResolvedLink {
  href: string;
  status: LinkStatus;
  target: '_self' | '_blank';
  rel?: string;
  external: boolean;
  isExternal: boolean;
  isPage: boolean;
  isBroken: boolean;
  pageId?: string;
  resolvedPath?: string;
  pageTitle?: string;
}

/**
 * Resolves a LinkDestination or legacy string into a ready-to-render link object.
 */
export function resolveLink(
  link: LinkDestination | string | undefined | null,
  options: ResolveLinkOptions = {}
): ResolvedLink {
  const { pages = [], siteSlug = '', mode = 'public' } = options;
  const flatPages = flattenPagesTree(pages);
  const pageMap = new Map<string, PageHierarchyNode>(flatPages.map((p) => [p.id, p]));

  // Default fallback
  const fallback: ResolvedLink = {
    href: '#',
    status: 'empty',
    target: '_self',
    external: false,
    isExternal: false,
    isPage: false,
    isBroken: false,
  };

  if (!link) return fallback;

  // Handle legacy string links (e.g. "https://...", "/about", "#hero")
  if (typeof link === 'string') {
    const trimmed = link.trim();
    if (!trimmed || trimmed === '#') return fallback;
    const isExt = /^https?:\/\//i.test(trimmed);
    return {
      href: sanitizeUri(trimmed),
      status: isExt ? 'external' : 'ok',
      target: isExt ? '_blank' : '_self',
      rel: isExt ? 'noopener noreferrer' : undefined,
      external: isExt,
      isExternal: isExt,
      isPage: false,
      isBroken: false,
    };
  }

  const target = link.target || (link.type === 'url' ? '_blank' : '_self');
  const isExternal = link.type === 'url';
  const rel = (target === '_blank' || isExternal) ? 'noopener noreferrer' : undefined;

  switch (link.type) {
    case 'page': {
      if (!link.pageId) {
        return { ...fallback, status: 'empty', isBroken: false };
      }
      const matchedPage = pageMap.get(link.pageId);
      if (!matchedPage) {
        // Target page does not exist in site tree (missing/deleted)
        return {
          href: `#broken-page:${link.pageId}`,
          status: 'missing',
          target: '_self',
          external: false,
          isExternal: false,
          isPage: true,
          isBroken: true,
          pageId: link.pageId,
        };
      }

      const anchorSuffix = link.anchor ? `#${link.anchor.replace(/^#/, '')}` : '';
      const pageStatus: LinkStatus = matchedPage.status === 'draft' ? 'draft' : 'ok';

      if (mode === 'preview') {
        // Preview mode: dispatches internal page switch in canvas
        return {
          href: `#preview-page:${matchedPage.id}${anchorSuffix}`,
          status: pageStatus,
          target: '_self',
          external: false,
          isExternal: false,
          isPage: true,
          isBroken: false,
          pageId: matchedPage.id,
          resolvedPath: matchedPage.path,
          pageTitle: matchedPage.title,
        };
      }

      if (mode === 'builder') {
        // Builder edit mode: anchor is inert for normal click, navigable on Ctrl+click
        return {
          href: `#builder-page:${matchedPage.id}`,
          status: pageStatus,
          target: '_self',
          external: false,
          isExternal: false,
          isPage: true,
          isBroken: false,
          pageId: matchedPage.id,
          resolvedPath: matchedPage.path,
          pageTitle: matchedPage.title,
        };
      }

      // Public site mode: resolve to public site path
      const basePath = siteSlug ? `/s/${siteSlug}` : '';
      const pagePath = matchedPage.path === '/' ? '' : matchedPage.path;
      const fullHref = `${basePath}${pagePath}${anchorSuffix}` || '/';

      return {
        href: sanitizeUri(fullHref),
        status: pageStatus,
        target,
        rel,
        external: false,
        isExternal: false,
        isPage: true,
        isBroken: false,
        pageId: matchedPage.id,
        resolvedPath: matchedPage.path,
        pageTitle: matchedPage.title,
      };
    }

    case 'anchor': {
      const cleanAnchor = link.anchor ? `#${link.anchor.replace(/^#/, '')}` : '#';
      return {
        href: cleanAnchor,
        status: 'ok',
        target: '_self',
        external: false,
        isExternal: false,
        isPage: false,
        isBroken: false,
      };
    }

    case 'url': {
      const safe = sanitizeUri(link.url);
      return {
        href: safe,
        status: 'external',
        target,
        rel: 'noopener noreferrer',
        external: true,
        isExternal: true,
        isPage: false,
        isBroken: false,
      };
    }

    case 'email': {
      const email = (link.email || '').trim().replace(/^mailto:/i, '');
      return {
        href: email ? `mailto:${email}` : '#',
        status: email ? 'ok' : 'empty',
        target: '_self',
        external: true,
        isExternal: true,
        isPage: false,
        isBroken: false,
      };
    }

    case 'phone': {
      const phone = (link.phone || '').trim().replace(/^tel:/i, '');
      return {
        href: phone ? `tel:${phone}` : '#',
        status: phone ? 'ok' : 'empty',
        target: '_self',
        external: true,
        isExternal: true,
        isPage: false,
        isBroken: false,
      };
    }

    case 'file': {
      const safe = sanitizeUri(link.fileUrl);
      return {
        href: safe,
        status: link.fileUrl ? 'ok' : 'empty',
        target: '_blank',
        rel: 'noopener noreferrer',
        external: true,
        isExternal: true,
        isPage: false,
        isBroken: false,
      };
    }

    default:
      return fallback;
  }
}

/**
 * Checks if a stored link destination is broken against known pages.
 */
export function isLinkBroken(
  link: LinkDestination | string | undefined | null,
  validPageIds: Set<string>
): boolean {
  if (!link) return false;
  if (typeof link === 'object' && link.type === 'page') {
    if (!link.pageId) return true;
    return !validPageIds.has(link.pageId);
  }
  return false;
}

/**
 * Recursively scans a component AST tree for all section and container IDs
 * so the LinkPicker can offer section anchors.
 */
export function extractSectionAnchors(root?: ComponentNode | null): Array<{ id: string; name: string }> {
  const anchors: Array<{ id: string; name: string }> = [];
  if (!root) return anchors;

  function traverse(node: ComponentNode) {
    if (node.type === 'section' || node.type === 'container' || node.props?.anchorId || node.props?.id) {
      const anchorId = node.props?.anchorId || node.props?.id || node.id;
      anchors.push({
        id: anchorId,
        name: node.name || `${node.type} (${anchorId})`,
      });
    }
    if (node.children) {
      for (const child of node.children) {
        traverse(child);
      }
    }
  }

  traverse(root);
  return anchors;
}

export interface LinkAuditFinding {
  nodeId: string;
  nodeName: string;
  nodeType: string;
  link: LinkDestination;
  severity: 'error' | 'warning';
  message: string;
  targetPageId?: string;
}

/**
 * Audits all links in a document tree for broken page references or draft links.
 */
export function auditTreeLinks(
  root: ComponentNode | null,
  pagesMap: Map<string, { id: string; title: string; status: string; path: string }>
): LinkAuditFinding[] {
  const findings: LinkAuditFinding[] = [];
  if (!root) return findings;

  function walk(node: ComponentNode) {
    const link: LinkDestination | undefined = node.props?.link;
    if (link && link.type === 'page' && link.pageId) {
      const targetPage = pagesMap.get(link.pageId);
      if (!targetPage) {
        findings.push({
          nodeId: node.id,
          nodeName: node.name,
          nodeType: node.type,
          link,
          severity: 'error',
          message: `Links to deleted page (ID: ${link.pageId})`,
          targetPageId: link.pageId,
        });
      } else if (targetPage.status === 'draft') {
        findings.push({
          nodeId: node.id,
          nodeName: node.name,
          nodeType: node.type,
          link,
          severity: 'warning',
          message: `Links to draft unpublished page "${targetPage.title}" (${targetPage.path})`,
          targetPageId: link.pageId,
        });
      }
    }

    // Check navbar manual links
    if (node.type === 'navbar' && Array.isArray(node.props?.links)) {
      for (const item of node.props.links) {
        if (item.link?.type === 'page' && item.link.pageId) {
          const targetPage = pagesMap.get(item.link.pageId);
          if (!targetPage) {
            findings.push({
              nodeId: node.id,
              nodeName: `${node.name} › "${item.label}"`,
              nodeType: 'navbar_item',
              link: item.link,
              severity: 'error',
              message: `Navbar item "${item.label}" links to deleted page`,
              targetPageId: item.link.pageId,
            });
          } else if (targetPage.status === 'draft') {
            findings.push({
              nodeId: node.id,
              nodeName: `${node.name} › "${item.label}"`,
              nodeType: 'navbar_item',
              link: item.link,
              severity: 'warning',
              message: `Navbar item "${item.label}" links to draft page "${targetPage.title}"`,
              targetPageId: item.link.pageId,
            });
          }
        }
      }
    }

    if (node.children) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }

  walk(root);
  return findings;
}
