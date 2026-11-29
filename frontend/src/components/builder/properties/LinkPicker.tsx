import React, { useState, useEffect } from 'react';
import type { LinkDestination, LinkType, ComponentNode } from '../../../types/builder';
import type { PageHierarchyNode, SitePageItem } from '../../../types/site';
import { flattenPagesTree, extractSectionAnchors, resolveLink } from '../../../lib/linkResolver';
import { siteApi } from '../../../lib/siteApi';
import {
  FileText,
  Anchor,
  Globe,
  Mail,
  Phone,
  Download,
  AlertTriangle,
  ExternalLink,
  Trash2,
  HelpCircle,
  FolderPlus,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface LinkPickerProps {
  value?: LinkDestination | string | null;
  onChange: (link: LinkDestination | undefined) => void;
  pagesTree?: PageHierarchyNode[];
  rootNode?: ComponentNode | null;
  label?: string;
  allowClear?: boolean;
  siteId?: string | null;
  siteSlug?: string;
  onMoveToSite?: () => void;
  onCreateSite?: () => void;
}

const LINK_TYPES: Array<{
  type: LinkType;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { type: 'page', label: 'Page', icon: FileText },
  { type: 'anchor', label: 'Anchor', icon: Anchor },
  { type: 'url', label: 'Web URL', icon: Globe },
  { type: 'email', label: 'Email', icon: Mail },
  { type: 'phone', label: 'Phone', icon: Phone },
  { type: 'file', label: 'File', icon: Download },
];

export const LinkPicker: React.FC<LinkPickerProps> = ({
  value,
  onChange,
  pagesTree = [],
  rootNode = null,
  label = 'Link Destination',
  allowClear = true,
  siteId = null,
  siteSlug = '',
  onMoveToSite,
  onCreateSite,
}) => {
  // Normalize incoming value: if null/undefined, keep null (do not force a dummy page)
  const currentLink: LinkDestination | null = typeof value === 'string'
    ? value.startsWith('#')
      ? { type: 'anchor', anchor: value.replace(/^#/, '') }
      : value.startsWith('mailto:')
      ? { type: 'email', email: value.replace(/^mailto:/, '') }
      : value.startsWith('tel:')
      ? { type: 'phone', phone: value.replace(/^tel:/, '') }
      : { type: 'url', url: value }
    : (value || null);

  const [activeType, setActiveType] = useState<LinkType>(currentLink?.type || 'page');
  const [flatPagesList, setFlatPagesList] = useState<Array<{ id: string; title: string; path: string; status: string; is_home: boolean }>>([]);
  const [isLoadingPages, setIsLoadingPages] = useState<boolean>(false);
  const [pagesLoadedSuccessfully, setPagesLoadedSuccessfully] = useState<boolean>(false);

  // Fetch all pages for the site if siteId is present, falling back to pagesTree
  useEffect(() => {
    let cancelled = false;
    async function loadPages() {
      if (!siteId) {
        // If no siteId, use pagesTree if passed, but do not mark loaded from API
        if (pagesTree && pagesTree.length > 0) {
          const flat = flattenPagesTree(pagesTree);
          setFlatPagesList(flat);
          setPagesLoadedSuccessfully(true);
        } else {
          setFlatPagesList([]);
          setPagesLoadedSuccessfully(false);
        }
        return;
      }

      setIsLoadingPages(true);
      try {
        const pages = await siteApi.getSitePages(siteId);
        if (!cancelled) {
          setFlatPagesList(pages);
          setPagesLoadedSuccessfully(true);
        }
      } catch (e) {
        // Fallback to tree if direct flat API fails
        if (!cancelled) {
          const flat = flattenPagesTree(pagesTree);
          setFlatPagesList(flat);
          setPagesLoadedSuccessfully(pagesTree.length > 0);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingPages(false);
        }
      }
    }

    loadPages();
    return () => {
      cancelled = true;
    };
  }, [siteId, pagesTree]);

  const sectionAnchors = extractSectionAnchors(rootNode);

  // Check if current pageId is broken: ONLY after pages list loaded successfully AND pageId is non-empty AND not in list
  const hasPageId = currentLink?.type === 'page' && !!currentLink.pageId;
  const isPageDeleted =
    hasPageId &&
    pagesLoadedSuccessfully &&
    !flatPagesList.some((p) => p.id === currentLink.pageId);

  // Resolve link destination for debugging aid & resolved path preview
  const resolved = resolveLink(currentLink, {
    pages: pagesTree.length > 0 ? pagesTree : (flatPagesList as any),
    siteSlug,
    mode: 'public',
  });

  const handleTypeChange = (newType: LinkType) => {
    setActiveType(newType);
    if (!currentLink) {
      if (newType === 'page') {
        onChange({ type: 'page', pageId: '' });
      } else if (newType === 'anchor') {
        onChange({ type: 'anchor', anchor: '' });
      } else if (newType === 'url') {
        onChange({ type: 'url', url: 'https://' });
      } else {
        onChange({ type: newType } as any);
      }
    } else {
      onChange({
        ...currentLink,
        type: newType,
      });
    }
  };

  const updateField = (field: keyof LinkDestination, val: any) => {
    const base: LinkDestination = currentLink || { type: activeType };
    onChange({
      ...base,
      type: activeType,
      [field]: val,
    });
  };

  const handleClear = () => {
    onChange(undefined);
  };

  const hasNoSite = !siteId && flatPagesList.length === 0;

  return (
    <div className="space-y-2">
      {/* Label and Clear */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-[#0a3d73] flex items-center gap-1.5">
          <span>{label}</span>
          {isPageDeleted && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
              <AlertTriangle className="w-3 h-3" />
              Broken Link
            </span>
          )}
        </label>
        {allowClear && (currentLink || value) && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[11px] text-[#71879d] hover:text-red-600 flex items-center gap-1 transition cursor-pointer"
            title="Remove link"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Link Type Segmented Tabs */}
      <div className="grid grid-cols-6 gap-1 p-1 bg-[#e6f2ff]/60 border border-[#cfe3f7] rounded-xl text-xs">
        {LINK_TYPES.map(({ type, label: typeLabel, icon: Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => handleTypeChange(type)}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
              activeType === type
                ? 'bg-[#0b6bcb] text-white shadow-xs'
                : 'text-[#4a6382] hover:text-[#0a3d73] hover:bg-white/60'
            }`}
            title={`Link to ${typeLabel}`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="truncate">{typeLabel}</span>
          </button>
        ))}
      </div>

      {/* Type Specific Controls */}
      <div className="p-3 bg-white rounded-xl border border-[#cfe3f7] shadow-2xs space-y-3">
        {/* 1. INTERNAL PAGE PICKER */}
        {activeType === 'page' && (
          <div className="space-y-2.5">
            {hasNoSite ? (
              <div className="p-3 rounded-lg bg-[#f4f9ff] border border-[#cfe3f7] text-center space-y-2.5">
                <p className="text-xs text-[#0a3d73] font-medium">
                  This page isn't part of a site yet
                </p>
                <p className="text-[11px] text-[#4a6382]">
                  Link buttons and elements across multiple pages by organizing this page inside a site.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {onMoveToSite && (
                    <button
                      type="button"
                      onClick={onMoveToSite}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-[#0b6bcb] text-white font-medium hover:bg-[#0a3d73] transition cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Move into a site</span>
                    </button>
                  )}
                  {onCreateSite && (
                    <button
                      type="button"
                      onClick={onCreateSite}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-[#e6f2ff] text-[#0b6bcb] border border-[#cfe3f7] font-medium hover:bg-[#d5e8ff] transition cursor-pointer"
                    >
                      <span>Create a site</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-[#4a6382]">
                    Select Site Page
                  </label>
                  {isLoadingPages && (
                    <span className="text-[10px] text-[#0b6bcb] flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Loading pages...
                    </span>
                  )}
                </div>
                <select
                  value={currentLink?.pageId || ''}
                  onChange={(e) => updateField('pageId', e.target.value)}
                  disabled={isLoadingPages && flatPagesList.length === 0}
                  className={`w-full px-3 py-1.5 text-xs rounded-lg border bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-hidden ${
                    isPageDeleted
                      ? 'border-red-400 bg-red-50 text-red-900'
                      : 'border-[#cfe3f7] focus:border-[#0b6bcb]'
                  }`}
                >
                  <option value="">-- Choose a page --</option>
                  {flatPagesList.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.is_home ? '🏠 ' : '📄 '}
                      {page.title} ({page.path}) {page.status === 'draft' ? '(Draft)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Resolved Path indicator */}
            {resolved.pageTitle && resolved.resolvedPath && !isPageDeleted && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#0b6bcb] bg-[#e6f2ff]/60 px-2.5 py-1 rounded-md border border-[#cfe3f7]">
                <ArrowRight className="w-3 h-3 shrink-0" />
                <span className="font-medium">Resolved Path:</span>
                <span className="font-mono text-[#0a3d73] font-semibold">{resolved.resolvedPath}</span>
              </div>
            )}

            {/* Broken Link Warning Alert */}
            {isPageDeleted && (
              <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <div className="text-[11px]">
                  <strong>Target page was deleted!</strong> Please pick an active page, or remove this link to avoid public 404 errors.
                </div>
              </div>
            )}

            {/* Optional Section Anchor on this page */}
            <div>
              <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
                Section Anchor (Optional)
              </label>
              <input
                type="text"
                value={currentLink?.anchor || ''}
                onChange={(e) => updateField('anchor', e.target.value)}
                placeholder="e.g. features, contact, faq"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}

        {/* 2. SECTION ANCHOR ON CURRENT PAGE */}
        {activeType === 'anchor' && (
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
                Section / Block on Current Page
              </label>
              {sectionAnchors.length > 0 ? (
                <div className="space-y-2">
                  <select
                    value={currentLink?.anchor || ''}
                    onChange={(e) => updateField('anchor', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
                  >
                    <option value="">-- Choose section on page --</option>
                    {sectionAnchors.map((s) => (
                      <option key={s.id} value={s.id}>
                        ⚓ #{s.id} ({s.name})
                      </option>
                    ))}
                  </select>
                  <div className="text-[10px] text-[#71879d]">Or enter custom section id:</div>
                </div>
              ) : null}
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[#0b6bcb] font-mono font-bold text-xs">#</span>
                <input
                  type="text"
                  value={currentLink?.anchor?.replace(/^#/, '') || ''}
                  onChange={(e) => updateField('anchor', e.target.value)}
                  placeholder="section-id"
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. EXTERNAL WEB URL */}
        {activeType === 'url' && (
          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
              External Web Address
            </label>
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#4a6382] shrink-0" />
              <input
                type="url"
                value={currentLink?.url || ''}
                onChange={(e) => updateField('url', e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}

        {/* 4. EMAIL LINK */}
        {activeType === 'email' && (
          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
              Recipient Email Address
            </label>
            <div className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#4a6382] shrink-0" />
              <input
                type="email"
                value={currentLink?.email || ''}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="contact@company.com"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}

        {/* 5. PHONE LINK */}
        {activeType === 'phone' && (
          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
              Telephone Number
            </label>
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#4a6382] shrink-0" />
              <input
                type="tel"
                value={currentLink?.phone || ''}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}

        {/* 6. DOWNLOADABLE FILE */}
        {activeType === 'file' && (
          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[#4a6382] mb-1">
              File Attachment URL
            </label>
            <div className="flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#4a6382] shrink-0" />
              <input
                type="text"
                value={currentLink?.fileUrl || ''}
                onChange={(e) => updateField('fileUrl', e.target.value)}
                placeholder="https://.../document.pdf"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#cfe3f7] bg-[#f4f9ff] text-[#0a3d73] placeholder:text-[#6a87aa] focus:bg-white focus:outline-hidden focus:border-[#0b6bcb]"
              />
            </div>
          </div>
        )}

        {/* Target: Open in New Tab */}
        <div className="pt-2 border-t border-[#cfe3f7] flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-[#0a3d73]">
            <input
              type="checkbox"
              checked={currentLink?.target === '_blank'}
              onChange={(e) => updateField('target', e.target.checked ? '_blank' : '_self')}
              className="w-3.5 h-3.5 rounded text-[#0b6bcb] border-[#cfe3f7] focus:ring-[#0b6bcb] cursor-pointer"
            />
            <span className="flex items-center gap-1">
              <span>Open in new tab</span>
              <ExternalLink className="w-3 h-3 text-[#71879d]" />
            </span>
          </label>
          <span className="text-[10px] text-[#71879d] flex items-center gap-1" title="rel='noopener noreferrer' is added automatically for security">
            <HelpCircle className="w-3 h-3" />
            <span>Secure</span>
          </span>
        </div>

        {/* Debugging Aid: Link debug line */}
        <div className="pt-2 border-t border-dashed border-[#cfe3f7] text-[10px] text-[#4a6382] font-mono flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[#0a3d73] font-semibold font-sans">Link debug:</span>
          <span>href: <strong className="text-[#0b6bcb]">{resolved.href || '#'}</strong></span>
          <span>status: <span className={`px-1 py-0.2 rounded font-bold ${resolved.status === 'ok' ? 'bg-emerald-100 text-emerald-800' : resolved.status === 'missing' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>{resolved.status}</span></span>
          {resolved.pageTitle && (
            <span>target: <strong>{resolved.pageTitle}</strong></span>
          )}
        </div>
      </div>
    </div>
  );
};

export default LinkPicker;
