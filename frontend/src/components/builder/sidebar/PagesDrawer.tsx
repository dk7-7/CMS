import React, { useState } from 'react';
import {
  FileText,
  Home,
  Plus,
  MoreVertical,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Trash2,
  Copy,
  Settings,
  Eye,
  EyeOff,
  Globe,
} from 'lucide-react';
import type { PageHierarchyNode, Site } from '../../../types/site';

interface PagesDrawerProps {
  currentSite: Site | null;
  sitesList: Site[];
  activePageId: string | null;
  tree: PageHierarchyNode[];
  onSelectPage: (pageId: string) => void;
  onSelectSite: (siteId: string) => void;
  onCreatePage: (template: 'blank' | 'landing' | 'about' | 'contact') => void;
  onSetHomePage: (pageId: string) => void;
  onToggleNav: (pageId: string, currentShow: boolean) => void;
  onMarkReady: (pageId: string, currentReady: boolean) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onOpenPageSettings: (pageId: string) => void;
}

export const PagesDrawer: React.FC<PagesDrawerProps> = ({
  currentSite,
  sitesList,
  activePageId,
  tree,
  onSelectPage,
  onSelectSite,
  onCreatePage,
  onSetHomePage,
  onToggleNav,
  onMarkReady,
  onDuplicatePage,
  onDeletePage,
  onOpenPageSettings,
}) => {
  const [isSiteSwitcherOpen, setIsSiteSwitcherOpen] = useState(false);
  const [isNewPageMenuOpen, setIsNewPageMenuOpen] = useState(false);
  const [activeMenuPageId, setActiveMenuPageId] = useState<string | null>(null);
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});

  const toggleCollapse = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getStatusBadge = (status: string, isReady?: boolean) => {
    if (status === 'published') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Live
        </span>
      );
    }
    if (status === 'ready' || isReady) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#0b6bcb] bg-[#f4f9ff] px-1.5 py-0.5 rounded border border-[#cfe3f7]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0b6bcb]" />
          Ready
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Draft
      </span>
    );
  };

  const renderTreeNode = (node: PageHierarchyNode, depth: number = 0) => {
    const isCurrent = node.id === activePageId;
    const hasChildren = node.children && node.children.length > 0;
    const isCollapsed = collapsedNodes[node.id] || false;
    const isMenuOpen = activeMenuPageId === node.id;

    return (
      <div key={node.id} className="flex flex-col">
        <div
          onClick={() => onSelectPage(node.id)}
          className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition text-xs select-none relative ${
            isCurrent
              ? 'bg-[#e6f2ff] text-[#0a3d73] font-semibold border border-[#90c5f9]'
              : 'hover:bg-[#f4f9ff] text-[#2c3e50] border border-transparent hover:border-[#cfe3f7]'
          }`}
          style={{ paddingLeft: `${Math.max(10, depth * 16 + 10)}px` }}
        >
          <div className="flex items-center gap-2 overflow-hidden flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => toggleCollapse(node.id, e)}
                className="w-4 h-4 flex items-center justify-center text-[#4a6382] hover:text-[#0a3d73] -ml-1"
              >
                {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className="w-3" />
            )}

            {node.is_home ? (
              <Home className="w-3.5 h-3.5 text-[#0b6bcb] shrink-0" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-[#4a6382] shrink-0" />
            )}

            <div className="flex flex-col truncate">
              <div className="flex items-center gap-1.5 truncate">
                <span className="truncate">{node.title}</span>
                {node.is_home && (
                  <span className="text-[9px] bg-[#0b6bcb]/10 text-[#0b6bcb] px-1 py-0.2 rounded font-mono font-medium">
                    Home
                  </span>
                )}
              </div>
              <span className="text-[10px] text-[#71879d] font-mono truncate">{node.path}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {getStatusBadge(node.status, Boolean(node.ready_revision_id))}

            {/* Context menu button */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenuPageId(isMenuOpen ? null : node.id);
                }}
                className="p-1 rounded hover:bg-white text-[#4a6382] hover:text-[#0a3d73] transition opacity-0 group-hover:opacity-100"
                title="Page options"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {/* Context Dropdown Menu */}
              {isMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-6 w-44 bg-white rounded-lg shadow-xl border border-[#cfe3f7] z-50 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPageSettings(node.id);
                      setActiveMenuPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#0b6bcb]" />
                    Page Settings
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onMarkReady(node.id, Boolean(node.ready_revision_id));
                      setActiveMenuPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0b6bcb]" />
                    {node.ready_revision_id ? 'Unmark Ready' : 'Mark as Ready'}
                  </button>

                  {!node.is_home && (
                    <button
                      type="button"
                      onClick={() => {
                        onSetHomePage(node.id);
                        setActiveMenuPageId(null);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5 text-amber-600" />
                      Set as Home Page
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onToggleNav(node.id, node.show_in_nav);
                      setActiveMenuPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
                  >
                    {node.show_in_nav ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-[#4a6382]" />
                        Hide from Nav
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#0b6bcb]" />
                        Show in Nav
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onDuplicatePage(node.id);
                      setActiveMenuPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#4a6382]" />
                    Duplicate Page
                  </button>

                  <div className="my-1 border-t border-[#cfe3f7]" />

                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Are you sure you want to delete "${node.title}"?`)) {
                        onDeletePage(node.id);
                      }
                      setActiveMenuPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Page
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Render child pages if not collapsed */}
        {hasChildren && !isCollapsed && (
          <div className="flex flex-col mt-0.5">
            {node.children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#f4f9ff]/40 p-3 select-none">
      {/* Site Selector Header */}
      <div className="mb-3 p-2.5 rounded-xl bg-white border border-[#cfe3f7] shadow-xs relative">
        <div className="text-[10px] uppercase font-bold tracking-wider text-[#71879d] mb-1">
          Active Website
        </div>
        <button
          type="button"
          onClick={() => setIsSiteSwitcherOpen(!isSiteSwitcherOpen)}
          className="w-full flex items-center justify-between text-left hover:bg-[#f4f9ff] p-1.5 -mx-1.5 rounded-lg transition cursor-pointer"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-6 h-6 rounded-md bg-[#0b6bcb]/10 border border-[#0b6bcb]/20 flex items-center justify-center text-[#0b6bcb] shrink-0 font-bold text-xs">
              <Globe className="w-3.5 h-3.5" />
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-[#0a3d73] truncate">
                {currentSite?.name || 'Standalone Pages'}
              </div>
              <div className="text-[10px] text-[#71879d] font-mono truncate">
                {currentSite ? `/s/${currentSite.slug}` : 'site_id: null'}
              </div>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-[#4a6382] shrink-0" />
        </button>

        {/* Site Switcher Dropdown */}
        {isSiteSwitcherOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-xl border border-[#cfe3f7] z-50 p-2 max-h-60 overflow-y-auto">
            <div className="text-[10px] font-semibold text-[#71879d] px-2 py-1 uppercase">Switch Website</div>
            {sitesList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  onSelectSite(s.id);
                  setIsSiteSwitcherOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition cursor-pointer ${
                  s.id === currentSite?.id
                    ? 'bg-[#e6f2ff] text-[#0a3d73] font-semibold'
                    : 'hover:bg-[#f4f9ff] text-[#2c3e50]'
                }`}
              >
                <div className="truncate">
                  <div>{s.name}</div>
                  <div className="text-[10px] text-[#71879d] font-mono">/s/{s.slug}</div>
                </div>
                {s.id === currentSite?.id && <span className="text-xs text-[#0b6bcb]">✓</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Pages Section Header with New Page CTA */}
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs font-bold text-[#0a3d73] uppercase tracking-wider">
          Pages Tree ({tree.length})
        </span>

        {/* New Page Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsNewPageMenuOpen(!isNewPageMenuOpen)}
            className="px-2 py-1 rounded-md bg-[#0b6bcb] hover:bg-[#0a3d73] text-white text-[11px] font-medium flex items-center gap-1 transition shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Page</span>
          </button>

          {isNewPageMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-[#cfe3f7] z-50 py-1.5 text-xs">
              <div className="px-3 py-1 text-[10px] font-bold text-[#71879d] uppercase">Choose Template</div>
              <button
                type="button"
                onClick={() => {
                  onCreatePage('blank');
                  setIsNewPageMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#0b6bcb]" />
                Blank Page
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreatePage('landing');
                  setIsNewPageMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Landing Page
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreatePage('about');
                  setIsNewPageMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                About Us Page
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreatePage('contact');
                  setIsNewPageMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#f4f9ff] text-[#0a3d73] flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-purple-600" />
                Contact Page
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pages Hierarchy Tree List */}
      <div className="flex-1 overflow-y-auto space-y-1 pr-1">
        {tree.length > 0 ? (
          tree.map((node) => renderTreeNode(node))
        ) : (
          <div className="p-6 text-center text-xs text-[#71879d] bg-white rounded-xl border border-dashed border-[#cfe3f7]">
            No pages found in this site. Click "+ New Page" above to add your first page.
          </div>
        )}
      </div>
    </div>
  );
};
