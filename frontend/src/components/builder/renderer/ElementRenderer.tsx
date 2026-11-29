import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import type { ComponentNode, Breakpoint, StyleProperties, NavbarItem } from '../../../types/builder';
import type { PageHierarchyNode } from '../../../types/site';
import { resolveLink } from '../../../lib/linkResolver';
import { ChevronDown, ChevronUp, Play, Image as ImageIcon, Menu, X, AlertCircle } from 'lucide-react';

/**
 * Validates and sanitizes link URIs, permitting only safe schemes.
 * Blocks javascript:, vbscript:, and unsafe data: execution vectors.
 */
export function getSafeUri(rawUri?: string | null): string {
  if (!rawUri) return '#';
  const trimmed = rawUri.trim();
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '#';
}

/**
 * Validates and sanitizes image sources. Permits relative paths, https://, and safe base64 images.
 */
export function getSafeImageUri(rawUri?: string | null): string | undefined {
  if (!rawUri) return undefined;
  const trimmed = rawUri.trim();
  if (
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

interface ElementRendererProps {
  node: ComponentNode;
  currentBreakpoint?: Breakpoint;
  isPreview?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string, e: React.MouseEvent) => void;
  dataContext?: Record<string, any>;
  children?: React.ReactNode;
  isEditorChild?: boolean;
  pagesTree?: PageHierarchyNode[];
  siteSlug?: string;
  currentPageId?: string;
  currentPagePath?: string;
  onNavigatePage?: (pageId: string) => void;
  mode?: 'builder' | 'preview' | 'public';
}

/**
 * Cascade responsive styles from Desktop down to Tablet and Mobile.
 */
export function getComputedStyles(
  node: ComponentNode,
  breakpoint: Breakpoint = 'desktop'
): React.CSSProperties {
  const desktop = node.styles?.desktop || {};
  const tablet = node.styles?.tablet || {};
  const mobile = node.styles?.mobile || {};

  const merged: StyleProperties = {
    ...desktop,
    ...(breakpoint === 'tablet' || breakpoint === 'mobile' ? tablet : {}),
    ...(breakpoint === 'mobile' ? mobile : {}),
  };

  // Convert StyleProperties to valid React inline CSSProperties
  const css: React.CSSProperties = {
    position: merged.position || 'static',
    display: merged.display || undefined,
    flexDirection: merged.flexDirection || undefined,
    justifyContent: merged.justifyContent || undefined,
    alignItems: merged.alignItems || undefined,
    flexWrap: merged.flexWrap || undefined,
    gap: merged.gap || undefined,
    gridTemplateColumns: merged.gridTemplateColumns || undefined,

    width: merged.width || undefined,
    height: merged.height ? String(merged.height).replace(/100vh/g, 'var(--frame-h, 100vh)') : undefined,
    minWidth: merged.minWidth || undefined,
    maxWidth: merged.maxWidth || undefined,
    minHeight: merged.minHeight ? String(merged.minHeight).replace(/100vh/g, 'var(--frame-h, 100vh)') : undefined,
    maxHeight: merged.maxHeight || undefined,
    zIndex: merged.zIndex !== undefined ? merged.zIndex : undefined,

    left: merged.left || undefined,
    top: merged.top || undefined,
    right: merged.right || undefined,
    bottom: merged.bottom || undefined,

    paddingTop: merged.paddingTop || undefined,
    paddingRight: merged.paddingRight || undefined,
    paddingBottom: merged.paddingBottom || undefined,
    paddingLeft: merged.paddingLeft || undefined,
    marginTop: merged.marginTop || undefined,
    marginRight: merged.marginRight || undefined,
    marginBottom: merged.marginBottom || undefined,
    marginLeft: merged.marginLeft || undefined,

    fontFamily: merged.fontFamily || undefined,
    fontSize: merged.fontSize || undefined,
    fontWeight: merged.fontWeight || undefined,
    fontStyle: merged.fontStyle || undefined,
    lineHeight: merged.lineHeight || undefined,
    letterSpacing: merged.letterSpacing || undefined,
    textAlign: merged.textAlign || undefined,
    color: merged.color || undefined,
    textDecoration: merged.textDecoration || undefined,
    textTransform: merged.textTransform || undefined,

    backgroundColor: merged.backgroundColor || undefined,
    backgroundImage: merged.backgroundImage ? `url(${merged.backgroundImage})` : undefined,
    backgroundSize: merged.backgroundSize || undefined,
    backgroundPosition: merged.backgroundPosition || undefined,
    backgroundRepeat: merged.backgroundRepeat || undefined,
    borderRadius: merged.borderRadius || undefined,
    borderWidth: merged.borderWidth || undefined,
    borderStyle: merged.borderStyle || undefined,
    borderColor: merged.borderColor || undefined,

    boxShadow: merged.boxShadow || undefined,
    opacity: merged.opacity !== undefined ? merged.opacity : undefined,
    overflow: merged.overflow || undefined,
    transform: merged.transform || undefined,
    cursor: merged.cursor || undefined,
  };

  return css;
}

/**
 * Resolve dynamic data binding variables like {{post.title}} against dataContext.
 */
function resolveDynamicValue(val: any, context?: Record<string, any>): any {
  if (typeof val !== 'string' || !context) return val;
  return val.replace(/\{\{([^}]+)\}\}/g, (_match, path) => {
    const keys = path.trim().split('.');
    let curr = context;
    for (const key of keys) {
      if (curr && typeof curr === 'object' && key in curr) {
        curr = curr[key];
      } else {
        return '';
      }
    }
    return curr !== undefined && curr !== null ? String(curr) : '';
  });
}

export const ElementRenderer: React.FC<ElementRendererProps> = ({
  node,
  currentBreakpoint = 'desktop',
  isPreview = false,
  selectedNodeId,
  onSelectNode,
  dataContext,
  children,
  isEditorChild = false,
  pagesTree = [],
  siteSlug = '',
  currentPageId,
  currentPagePath,
  onNavigatePage,
  mode,
}) => {
  const navigate = useNavigate();
  const effectiveMode: 'builder' | 'preview' | 'public' = mode || (isPreview ? 'preview' : 'public');
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [accordionOpen, setAccordionOpen] = useState<Record<number, boolean>>({});
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  if (node.isHidden && isPreview) return null;

  const style = getComputedStyles(node, currentBreakpoint);

  if (isEditorChild) {
    // In editor mode, CanvasElementWrapper is the positioned outer box.
    // Clear inner element's absolute coords to prevent double offset displacement!
    style.position = 'relative';
    style.left = undefined;
    style.top = undefined;
    style.right = undefined;
    style.bottom = undefined;
    style.width = '100%';
    style.maxWidth = '100%';
  }

  // Dynamic props resolution
  const resolvedProps: Record<string, any> = {};
  for (const [key, val] of Object.entries(node.props || {})) {
    if (node.bindings && node.bindings[key] && dataContext) {
      const bindPath = node.bindings[key];
      resolvedProps[key] = resolveDynamicValue(`{{${bindPath}}}`, dataContext);
    } else {
      resolvedProps[key] = resolveDynamicValue(val, dataContext);
    }
  }

  const isSelected = effectiveMode === 'builder' && selectedNodeId === node.id;

  const handleClick = (e: React.MouseEvent) => {
    if (effectiveMode === 'builder' && onSelectNode) {
      e.stopPropagation();
      onSelectNode(node.id, e);
    }
  };

  const handleAnchorClick = (e: React.MouseEvent, href: string) => {
    if (href && href.startsWith('#')) {
      const anchorId = href.replace(/^#/, '');
      const targetEl = document.getElementById(anchorId);
      if (targetEl) {
        e.preventDefault();
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        targetEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    }
  };

  const handleLinkNavigation = (e: React.MouseEvent, linkDest: any) => {
    const resolved = resolveLink(linkDest, {
      pages: pagesTree,
      siteSlug,
      mode: effectiveMode,
      currentPagePath,
    });

    if (effectiveMode === 'preview') {
      if (resolved.isPage && resolved.pageId && onNavigatePage) {
        e.preventDefault();
        e.stopPropagation();
        onNavigatePage(resolved.pageId);
        return;
      }
      if (resolved.href && resolved.href.startsWith('#')) {
        handleAnchorClick(e, resolved.href);
        return;
      }
    }

    if (effectiveMode === 'public') {
      // Allow user to Ctrl+click or middle click to open in new tab naturally
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || resolved.target === '_blank') {
        return;
      }
      // If internal anchor on current page
      if (resolved.href && resolved.href.startsWith('#')) {
        handleAnchorClick(e, resolved.href);
        return;
      }
      // Internal page route client navigation via React Router navigate
      if (resolved.isPage || (resolved.href && resolved.href.startsWith('/'))) {
        e.preventDefault();
        navigate(resolved.href);
        return;
      }
    }
  };

  const renderChildren = () => {
    if (children !== undefined) return children;
    if (!node.children || node.children.length === 0) return null;
    return node.children.map((child) => (
      <ElementRenderer
        key={child.id}
        node={child}
        currentBreakpoint={currentBreakpoint}
        isPreview={isPreview}
        selectedNodeId={selectedNodeId}
        onSelectNode={onSelectNode}
        dataContext={dataContext}
        pagesTree={pagesTree}
        siteSlug={siteSlug}
        currentPageId={currentPageId}
        currentPagePath={currentPagePath}
        onNavigatePage={onNavigatePage}
        mode={effectiveMode}
      />
    ));
  };

  // Component Type Dispatcher
  switch (node.type) {
    // -------------------------------------------------------------
    // BASICS
    // -------------------------------------------------------------
    case 'heading': {
      const level = resolvedProps.level || 2;
      const HeadingTag = level === 1 ? 'h1' : level === 3 ? 'h3' : level === 4 ? 'h4' : level === 5 ? 'h5' : level === 6 ? 'h6' : 'h2';
      return (
        <HeadingTag
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`${isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''}`}
        >
          {resolvedProps.text || 'Heading'}
        </HeadingTag>
      );
    }

    case 'text':
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`${isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''}`}
        >
          {resolvedProps.content ? (
            <div
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(resolvedProps.content, {
                  ALLOWED_TAGS: [
                    'p', 'b', 'i', 'em', 'strong', 'a', 'span', 'br', 'ul', 'ol', 'li',
                    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre'
                  ],
                  ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style'],
                }),
              }}
            />
          ) : (
            <p>{resolvedProps.text || 'Add text here...'}</p>
          )}
        </div>
      );

    case 'button': {
      const linkDest = resolvedProps.link || resolvedProps.href;
      const resolved = resolveLink(linkDest, {
        pages: pagesTree,
        siteSlug,
        mode: effectiveMode,
        currentPagePath,
      });

      return (
        <a
          id={node.id}
          href={effectiveMode === 'builder' ? undefined : (resolved.href || '#')}
          target={resolved.target}
          rel={resolved.rel}
          style={style}
          onClick={(e) => {
            if (effectiveMode === 'builder') {
              e.preventDefault();
              handleClick(e);
            } else {
              handleLinkNavigation(e, linkDest);
            }
          }}
          className={`inline-flex items-center justify-center transition cursor-pointer relative ${
            isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''
          }`}
        >
          {resolvedProps.label || 'Click Me'}
          {resolved.isBroken && effectiveMode === 'builder' && (
            <span
              title="Broken Link: target page does not exist or was deleted"
              className="absolute -top-2 -right-2 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono flex items-center gap-0.5 shadow-xs"
            >
              <AlertCircle className="w-2.5 h-2.5" /> Broken
            </span>
          )}
        </a>
      );
    }

    case 'image': {
      const safeSrc = getSafeImageUri(resolvedProps.src);
      const linkDest = resolvedProps.link || resolvedProps.href;
      const hasLink = Boolean(linkDest && (typeof linkDest === 'string' ? linkDest !== '#' : linkDest.type));
      const resolved = hasLink
        ? resolveLink(linkDest, {
            pages: pagesTree,
            siteSlug,
            mode: effectiveMode,
            currentPagePath,
          })
        : null;

      // Construct responsive srcSet if variants exist
      let srcSetString: string | undefined = undefined;
      if (resolvedProps.variants && typeof resolvedProps.variants === 'object') {
        const entries = Object.entries(resolvedProps.variants)
          .filter(([_, url]) => Boolean(url))
          .map(([width, url]) => `${url} ${width}w`);
        if (entries.length > 0) {
          srcSetString = entries.join(', ');
        }
      }

      const isDecorative = Boolean(resolvedProps.decorative);
      const isPriority = Boolean(resolvedProps.priority);

      const imgContent = safeSrc ? (
        <img
          src={safeSrc}
          srcSet={srcSetString}
          sizes={srcSetString ? (resolvedProps.sizes || '(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 1440px') : undefined}
          width={resolvedProps.width || undefined}
          height={resolvedProps.height || undefined}
          alt={isDecorative ? '' : (resolvedProps.alt || '')}
          aria-hidden={isDecorative ? 'true' : undefined}
          style={{
            objectFit: (resolvedProps.objectFit as any) || 'cover',
            objectPosition: resolvedProps.focalPoint || 'center',
          }}
          className="w-full h-full block"
          loading={isPriority ? 'eager' : 'lazy'}
          fetchPriority={isPriority ? 'high' : 'auto'}
        />
      ) : (
        <div className="w-full h-full min-h-[140px] bg-[#e6f2ff] flex flex-col items-center justify-center text-[#4a6382] p-4 text-center">
          <ImageIcon className="w-8 h-8 mb-1 text-[#0b6bcb]" />
          <span className="text-xs font-mono">Image Element</span>
        </div>
      );

      return (
        <div
          id={node.id}
          style={style}
          onClick={(e) => {
            if (effectiveMode !== 'builder' && hasLink && resolved) {
              handleLinkNavigation(e, linkDest);
            } else {
              handleClick(e);
            }
          }}
          className={`overflow-hidden relative ${
            hasLink && effectiveMode !== 'builder' ? 'cursor-pointer hover:opacity-95' : ''
          } ${isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''}`}
        >
          {hasLink && effectiveMode !== 'builder' ? (
            <a
              href={resolved?.href || '#'}
              target={resolved?.target}
              rel={resolved?.rel}
              onClick={(e) => handleLinkNavigation(e, linkDest)}
              className="block w-full h-full"
            >
              {imgContent}
            </a>
          ) : (
            imgContent
          )}
        </div>
      );
    }

    case 'video':
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`overflow-hidden relative aspect-video bg-black/5 rounded-lg flex items-center justify-center ${
            isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''
          }`}
        >
          {resolvedProps.src ? (
            resolvedProps.src.includes('youtube') || resolvedProps.src.includes('vimeo') ? (
              <iframe
                src={resolvedProps.src}
                title={node.name}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                src={resolvedProps.src}
                poster={resolvedProps.poster}
                controls={resolvedProps.controls ?? true}
                autoPlay={resolvedProps.autoPlay}
                loop={resolvedProps.loop}
                muted={resolvedProps.autoPlay ? true : resolvedProps.muted}
                playsInline={resolvedProps.autoPlay ? true : resolvedProps.playsInline}
                preload={resolvedProps.preload || 'metadata'}
                className="w-full h-full object-cover"
              >
                {resolvedProps.captionUrl && (
                  <track kind="captions" src={resolvedProps.captionUrl} default />
                )}
              </video>
            )
          ) : (
            <div className="flex flex-col items-center gap-2 text-[#4a6382]">
              <Play className="w-8 h-8 text-[#0b6bcb]" />
              <span className="text-xs font-mono">Video Element</span>
            </div>
          )}
        </div>
      );

    case 'divider':
      return (
        <hr
          id={node.id}
          style={{
            ...style,
            borderTop: `${resolvedProps.thickness || '1px'} ${resolvedProps.variant || 'solid'} ${
              resolvedProps.color || '#cfe3f7'
            }`,
          }}
          onClick={handleClick}
          className={`my-3 border-0 ${isSelected ? 'ring-2 ring-[#0b6bcb]' : ''}`}
        />
      );

    case 'spacer':
      return (
        <div
          id={node.id}
          style={{ ...style, height: resolvedProps.height || '32px' }}
          onClick={handleClick}
          className={`${isSelected ? 'ring-2 ring-[#0b6bcb] bg-blue-50/20' : ''}`}
        />
      );

    // -------------------------------------------------------------
    // LAYOUT
    // -------------------------------------------------------------
    case 'section': {
      const bgMedia = resolvedProps.bgMedia;
      return (
        <section
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`relative w-full overflow-hidden ${
            isSelected ? 'ring-2 ring-[#0b6bcb] ring-inset' : ''
          }`}
        >
          {bgMedia?.type === 'video' && bgMedia.url && (
            <video
              src={bgMedia.url}
              poster={bgMedia.poster}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
          )}
          {bgMedia?.type === 'image' && bgMedia.url && (
            <img
              src={bgMedia.url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
          )}
          {bgMedia?.overlayColor && (
            <div
              className="absolute inset-0 pointer-events-none z-0"
              style={{ backgroundColor: bgMedia.overlayColor }}
            />
          )}
          <div className="relative z-10 w-full">
            {renderChildren()}
          </div>
        </section>
      );
    }

    case 'container':
    case 'columns':
    case 'grid': {
      const bgMedia = resolvedProps.bgMedia;
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`relative overflow-hidden ${isSelected ? 'ring-2 ring-[#0b6bcb]' : ''}`}
        >
          {bgMedia?.type === 'video' && bgMedia.url && (
            <video
              src={bgMedia.url}
              poster={bgMedia.poster}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
          )}
          {bgMedia?.type === 'image' && bgMedia.url && (
            <img
              src={bgMedia.url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
            />
          )}
          {bgMedia?.overlayColor && (
            <div
              className="absolute inset-0 pointer-events-none z-0"
              style={{ backgroundColor: bgMedia.overlayColor }}
            />
          )}
          <div className="relative z-10 w-full h-full">
            {renderChildren()}
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------
    // CONTENT
    // -------------------------------------------------------------
    case 'cards':
    case 'gallery':
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`grid gap-4 ${isSelected ? 'ring-2 ring-[#0b6bcb]' : ''}`}
        >
          {renderChildren()}
        </div>
      );

    case 'testimonial':
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`p-6 rounded-xl border border-[#cfe3f7] bg-white shadow-2xs space-y-3 ${
            isSelected ? 'ring-2 ring-[#0b6bcb]' : ''
          }`}
        >
          <p className="italic text-sm text-[#0a3d73] leading-relaxed">
            "{resolvedProps.quote || 'This visual page builder transformed our entire editorial workflow.'}"
          </p>
          <div className="flex items-center gap-3 pt-2 border-t border-[#cfe3f7]">
            {resolvedProps.avatar && (
              <img
                src={resolvedProps.avatar}
                alt={resolvedProps.author}
                className="w-9 h-9 rounded-full object-cover"
              />
            )}
            <div>
              <div className="text-xs font-semibold text-[#0a3d73]">
                {resolvedProps.author || 'Jane Doe'}
              </div>
              <div className="text-[11px] text-[#4a6382]">
                {resolvedProps.role || 'Design Lead'}
              </div>
            </div>
          </div>
        </div>
      );

    case 'accordion': {
      const items: Array<{ title: string; content: string }> = resolvedProps.items || [
        { title: 'What is this visual builder?', content: 'A modern visual drag-and-drop page builder.' },
        { title: 'Is it mobile responsive?', content: 'Yes, with per-breakpoint style overrides.' },
      ];
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`space-y-2.5 w-full ${isSelected ? 'ring-2 ring-[#0b6bcb]' : ''}`}
        >
          {items.map((it, idx) => {
            const isOpen = accordionOpen[idx] ?? false;
            return (
              <div key={idx} className="border border-[#cfe3f7] rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setAccordionOpen((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  className="w-full px-4 py-3 text-left text-xs font-semibold text-[#0a3d73] flex items-center justify-between bg-[#f4f9ff] hover:bg-[#e6f2ff] transition"
                >
                  <span>{it.title}</span>
                  {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {isOpen && (
                  <div className="px-4 py-3 text-xs text-[#4a6382] leading-relaxed border-t border-[#cfe3f7]">
                    {it.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    case 'tabs': {
      const tabs: Array<{ title: string; content: string }> = resolvedProps.tabs || [
        { title: 'Overview', content: 'Comprehensive overview details.' },
        { title: 'Specifications', content: 'Detailed technical specs.' },
      ];
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`w-full rounded-xl border border-[#cfe3f7] bg-white overflow-hidden ${
            isSelected ? 'ring-2 ring-[#0b6bcb]' : ''
          }`}
        >
          <div className="flex border-b border-[#cfe3f7] bg-[#f4f9ff]">
            {tabs.map((tab, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTabIdx(idx)}
                className={`px-4 py-2.5 text-xs font-medium transition cursor-pointer ${
                  activeTabIdx === idx
                    ? 'border-b-2 border-[#0b6bcb] text-[#0b6bcb] bg-white font-semibold'
                    : 'text-[#4a6382] hover:text-[#0a3d73]'
                }`}
              >
                {tab.title}
              </button>
            ))}
          </div>
          <div className="p-4 text-xs text-[#0a3d73] leading-relaxed">
            {tabs[activeTabIdx]?.content || ''}
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------
    // FORMS
    // -------------------------------------------------------------
    case 'input':
      return (
        <div id={node.id} style={style} onClick={handleClick} className="w-full space-y-1">
          {resolvedProps.label && (
            <label className="block text-xs font-medium text-[#0a3d73]">
              {resolvedProps.label}
            </label>
          )}
          <input
            type={resolvedProps.inputType || 'text'}
            placeholder={resolvedProps.placeholder || ''}
            disabled={!isPreview}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] bg-white text-[#0a3d73] focus:outline-none focus:border-[#0b6bcb]"
          />
        </div>
      );

    case 'textarea':
      return (
        <div id={node.id} style={style} onClick={handleClick} className="w-full space-y-1">
          {resolvedProps.label && (
            <label className="block text-xs font-medium text-[#0a3d73]">
              {resolvedProps.label}
            </label>
          )}
          <textarea
            rows={resolvedProps.rows || 3}
            placeholder={resolvedProps.placeholder || ''}
            disabled={!isPreview}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#cfe3f7] bg-white text-[#0a3d73] focus:outline-none focus:border-[#0b6bcb]"
          />
        </div>
      );

    case 'submit_button':
      return (
        <button
          id={node.id}
          type="button"
          style={style}
          onClick={handleClick}
          className={`px-5 py-2.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0956a8] text-white text-xs font-semibold transition cursor-pointer ${
            isSelected ? 'ring-2 ring-[#0b6bcb] ring-offset-1' : ''
          }`}
        >
          {resolvedProps.label || 'Submit Form'}
        </button>
      );

    // -------------------------------------------------------------
    // NAVIGATION
    // -------------------------------------------------------------
    case 'navbar': {
      // Build effective nav items from Auto (pagesTree) or Manual (items)
      interface DisplayNavItem {
        id: string;
        label: string;
        link: any;
        children?: DisplayNavItem[];
      }

      let navItems: DisplayNavItem[] = [];

      const isAuto = (resolvedProps.navMode || 'auto') === 'auto';
      if (isAuto && pagesTree && pagesTree.length > 0) {
        navItems = pagesTree
          .filter((p) => p.show_in_nav !== false)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((p) => ({
            id: p.id,
            label: p.title,
            link: { type: 'page', pageId: p.id },
            children: (p.children || [])
              .filter((c) => c.show_in_nav !== false)
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((c) => ({
                id: c.id,
                label: c.title,
                link: { type: 'page', pageId: c.id },
              })),
          }));
      } else if (resolvedProps.items && Array.isArray(resolvedProps.items) && resolvedProps.items.length > 0) {
        navItems = (resolvedProps.items as NavbarItem[]).map((it) => ({
          id: it.id,
          label: it.label,
          link: it.link,
          children: it.children?.map((c) => ({
            id: c.id,
            label: c.label,
            link: c.link,
          })),
        }));
      } else if (resolvedProps.links && Array.isArray(resolvedProps.links)) {
        navItems = resolvedProps.links.map((l: any, i: number) => ({
          id: `legacy-${i}`,
          label: l.label,
          link: l.href,
        }));
      } else {
        // Fallback default
        navItems = [
          { id: '1', label: 'Home', link: '/' },
          { id: '2', label: 'About', link: '/about' },
          { id: '3', label: 'Contact', link: '/contact' },
        ];
      }

      const isItemActive = (linkDest: any) => {
        const res = resolveLink(linkDest, { pages: pagesTree, siteSlug, currentPagePath });
        if (res.isPage && res.pageId && currentPageId) {
          return res.pageId === currentPageId;
        }
        if (currentPagePath && res.resolvedPath) {
          return res.resolvedPath === currentPagePath;
        }
        return false;
      };

      const isMobile = currentBreakpoint === 'mobile';
      const isSticky = Boolean(resolvedProps.sticky);

      return (
        <header
          id={node.id}
          style={{
            ...style,
            position: isSticky ? 'sticky' : style.position || 'relative',
            top: isSticky ? 0 : style.top,
            zIndex: isSticky ? 40 : style.zIndex,
          }}
          onClick={handleClick}
          className={`w-full border-b border-[#cfe3f7] bg-white/95 backdrop-blur-md px-6 py-3 transition ${
            isSelected ? 'ring-2 ring-[#0b6bcb]' : ''
          }`}
        >
          <div className="flex items-center justify-between max-w-7xl mx-auto">
            {/* Brand Logo / Text */}
            <div className="font-serif font-bold text-base text-[#0a3d73] tracking-tight shrink-0">
              {resolvedProps.brandName || 'Brand Logo'}
            </div>

            {/* Desktop Navigation */}
            {!isMobile && (
              <nav className="flex items-center gap-6 text-xs font-medium text-[#4a6382]" role="navigation" aria-label="Main Navigation">
                {navItems.map((item) => {
                  const active = isItemActive(item.link);
                  const resolved = resolveLink(item.link, {
                    pages: pagesTree,
                    siteSlug,
                    mode: effectiveMode,
                    currentPagePath,
                  });
                  const hasDropdown = item.children && item.children.length > 0;

                  return (
                    <div
                      key={item.id}
                      className="relative group"
                      onMouseEnter={() => hasDropdown && setOpenDropdownId(item.id)}
                      onMouseLeave={() => hasDropdown && setOpenDropdownId(null)}
                    >
                      <a
                        href={effectiveMode === 'builder' ? undefined : (resolved.href || '#')}
                        target={resolved.target}
                        rel={resolved.rel}
                        aria-current={active ? 'page' : undefined}
                        onClick={(e) => {
                          if (effectiveMode === 'builder') {
                            e.preventDefault();
                          } else {
                            handleLinkNavigation(e, item.link);
                          }
                        }}
                        className={`inline-flex items-center gap-1 transition cursor-pointer py-1 ${
                          active
                            ? 'text-[#0b6bcb] font-semibold border-b-2 border-[#0b6bcb]'
                            : 'hover:text-[#0b6bcb]'
                        }`}
                      >
                        <span>{item.label}</span>
                        {hasDropdown && <ChevronDown className="w-3 h-3 text-[#6a87aa] group-hover:rotate-180 transition-transform" />}
                        {resolved.isBroken && effectiveMode === 'builder' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500" title="Broken link" />
                        )}
                      </a>

                      {/* Dropdown Menu (1 level) */}
                      {hasDropdown && openDropdownId === item.id && (
                        <div className="absolute top-full left-0 mt-1 min-w-[160px] bg-white rounded-lg shadow-lg border border-[#cfe3f7] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                          {item.children!.map((sub) => {
                            const subActive = isItemActive(sub.link);
                            const subResolved = resolveLink(sub.link, {
                              pages: pagesTree,
                              siteSlug,
                              mode: effectiveMode,
                              currentPagePath,
                            });
                            return (
                              <a
                                key={sub.id}
                                href={effectiveMode === 'builder' ? undefined : (subResolved.href || '#')}
                                target={subResolved.target}
                                rel={subResolved.rel}
                                aria-current={subActive ? 'page' : undefined}
                                onClick={(e) => {
                                  if (effectiveMode === 'builder') {
                                    e.preventDefault();
                                  } else {
                                    handleLinkNavigation(e, sub.link);
                                    setOpenDropdownId(null);
                                  }
                                }}
                                className={`block px-3 py-1.5 text-xs transition cursor-pointer ${
                                  subActive
                                    ? 'bg-[#e6f2ff] text-[#0b6bcb] font-semibold'
                                    : 'text-[#0a3d73] hover:bg-[#f4f9ff] hover:text-[#0b6bcb]'
                                }`}
                              >
                                {sub.label}
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            )}

            {/* Right Side: CTA Button and/or Mobile Menu Toggle */}
            <div className="flex items-center gap-3">
              {resolvedProps.showCta && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (effectiveMode !== 'builder' && resolvedProps.ctaLink) {
                      handleLinkNavigation(e, resolvedProps.ctaLink);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
                >
                  {resolvedProps.ctaLabel || 'Contact Us'}
                </button>
              )}

              {/* Mobile Hamburger Toggle */}
              {isMobile && (
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="p-1.5 rounded-lg border border-[#cfe3f7] text-[#0a3d73] hover:bg-[#f4f9ff] transition cursor-pointer"
                  aria-label="Toggle Navigation Menu"
                >
                  {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          {/* Mobile Dropdown Panel */}
          {isMobile && isMobileMenuOpen && (
            <div className="pt-3 pb-2 border-t border-[#cfe3f7] mt-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-150">
              {navItems.map((item) => {
                const active = isItemActive(item.link);
                const resolved = resolveLink(item.link, {
                  pages: pagesTree,
                  siteSlug,
                  mode: effectiveMode,
                  currentPagePath,
                });
                return (
                  <div key={item.id} className="space-y-1">
                    <a
                      href={effectiveMode === 'builder' ? undefined : (resolved.href || '#')}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => {
                        if (effectiveMode === 'builder') {
                          e.preventDefault();
                        } else {
                          handleLinkNavigation(e, item.link);
                          setIsMobileMenuOpen(false);
                        }
                      }}
                      className={`block px-3 py-1.5 rounded-md text-xs font-medium transition ${
                        active
                          ? 'bg-[#e6f2ff] text-[#0b6bcb] font-semibold'
                          : 'text-[#0a3d73] hover:bg-[#f4f9ff]'
                      }`}
                    >
                      {item.label}
                    </a>
                    {item.children && item.children.length > 0 && (
                      <div className="pl-3 pr-2 py-1 space-y-1 bg-[#f4f9ff]/70 rounded-lg ml-3 border border-[#cfe3f7]/60">
                        {item.children.map((sub) => {
                          const subActive = isItemActive(sub.link);
                          const subResolved = resolveLink(sub.link, {
                            pages: pagesTree,
                            siteSlug,
                            mode: effectiveMode,
                            currentPagePath,
                          });
                          return (
                            <a
                              key={sub.id}
                              href={effectiveMode === 'builder' ? undefined : (subResolved.href || '#')}
                              aria-current={subActive ? 'page' : undefined}
                              onClick={(e) => {
                                if (effectiveMode === 'builder') {
                                  e.preventDefault();
                                } else {
                                  handleLinkNavigation(e, sub.link);
                                  setIsMobileMenuOpen(false);
                                }
                              }}
                              className={`block px-3 py-1 rounded-md text-xs transition ${
                                subActive
                                  ? 'bg-[#e6f2ff] text-[#0b6bcb] font-semibold'
                                  : 'text-[#4a6382] hover:bg-[#f4f9ff]'
                              }`}
                            >
                              {sub.label}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </header>
      );
    }

    case 'footer':
      return (
        <footer
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`w-full border-t border-[#cfe3f7] bg-[#f4f9ff] px-6 py-6 text-center text-xs text-[#4a6382] space-y-2 ${
            isSelected ? 'ring-2 ring-[#0b6bcb]' : ''
          }`}
        >
          <p>{resolvedProps.copyright || '© 2026 All Rights Reserved.'}</p>
        </footer>
      );

    default:
      return (
        <div
          id={node.id}
          style={style}
          onClick={handleClick}
          className={`p-4 border border-dashed border-[#cfe3f7] rounded-lg bg-[#f4f9ff] text-xs text-[#4a6382] ${
            isSelected ? 'ring-2 ring-[#0b6bcb]' : ''
          }`}
        >
          <span className="font-mono font-medium">[{node.type}]</span>: {node.name}
          {renderChildren()}
        </div>
      );
  }
};
