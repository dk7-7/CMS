import React, { useState } from 'react';
import type { ComponentNode, Breakpoint, PageMeta } from '../../../types/builder';
import type { PageHierarchyNode } from '../../../types/site';
import {
  Sliders,
  Type,
  Layout,
  Palette,
  Database,
  Trash2,
  Copy,
  Info,
  RotateCcw,
} from 'lucide-react';
import { PageProperties } from './PageProperties';
import { ContentInspector } from './ContentInspector';
import { TypographyInspector } from './TypographyInspector';
import { LayoutInspector } from './LayoutInspector';
import { StyleInspector } from './StyleInspector';
import { CmsInspector } from './CmsInspector';

export interface PropertiesPanelProps {
  selectedNode: ComponentNode | null;
  currentBreakpoint: Breakpoint;
  pageMeta: PageMeta;
  pagesTree?: PageHierarchyNode[];
  rootNode?: ComponentNode | null;
  siteId?: string | null;
  siteSlug?: string;
  onMoveToSite?: () => void;
  onCreateSite?: () => void;
  onUpdateNodeProps: (nodeId: string, props: Record<string, any>) => void;
  onUpdateNodeStyles: (nodeId: string, styles: Record<string, any>) => void;
  onUpdateNodeName: (nodeId: string, name: string) => void;
  onUpdatePageMeta: (meta: Partial<PageMeta>) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenMediaPicker?: (onSelectUrl: (url: string) => void) => void;
  onResetBreakpointStyle?: (nodeId: string, styleKey: string) => void;
  onResetBreakpointStyles?: (nodeId: string) => void;
}

type InspectorTab = 'props' | 'typography' | 'layout' | 'style' | 'binding';

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedNode,
  currentBreakpoint,
  pageMeta,
  pagesTree = [],
  rootNode = null,
  siteId = null,
  siteSlug = '',
  onMoveToSite,
  onCreateSite,
  onUpdateNodeProps,
  onUpdateNodeStyles,
  onUpdateNodeName,
  onUpdatePageMeta,
  onDuplicateNode,
  onDeleteNode,
  onOpenMediaPicker,
  onResetBreakpointStyle,
  onResetBreakpointStyles,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('props');

  // If no node is selected, render the dedicated Page-Level Inspector
  if (!selectedNode) {
    return (
      <PageProperties
        pageMeta={pageMeta}
        onUpdatePageMeta={onUpdatePageMeta}
        onOpenMediaPicker={onOpenMediaPicker}
      />
    );
  }

  // Active Breakpoint Styles Resolution
  const activeStyles =
    currentBreakpoint === 'mobile' && selectedNode.styles?.mobile
      ? { ...selectedNode.styles.desktop, ...selectedNode.styles.tablet, ...selectedNode.styles.mobile }
      : currentBreakpoint === 'tablet' && selectedNode.styles?.tablet
      ? { ...selectedNode.styles.desktop, ...selectedNode.styles.tablet }
      : selectedNode.styles?.desktop || {};

  const handleStyleChange = (prop: string, value: any) => {
    onUpdateNodeStyles(selectedNode.id, { [prop]: value });
  };

  const handlePropChange = (prop: string, value: any) => {
    onUpdateNodeProps(selectedNode.id, { [prop]: value });
  };

  const hasBreakpointOverrides =
    currentBreakpoint !== 'desktop' &&
    selectedNode.styles?.[currentBreakpoint] &&
    Object.keys(selectedNode.styles[currentBreakpoint] || {}).length > 0;

  // Breakpoint override check for specific style key
  const isKeyOverridden = (key: string) => {
    return (
      currentBreakpoint !== 'desktop' &&
      (selectedNode.styles?.[currentBreakpoint] as any)?.[key] !== undefined
    );
  };

  const renderOverrideDot = (key: string) => {
    if (!isKeyOverridden(key)) return null;
    return (
      <span className="inline-flex items-center gap-1 text-[9px] font-mono text-amber-600 bg-amber-50 px-1 py-0.2 rounded border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
        <span>override</span>
        {onResetBreakpointStyle && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onResetBreakpointStyle(selectedNode.id, key);
            }}
            className="text-[9px] text-[#0b6bcb] hover:underline font-semibold ml-0.5 cursor-pointer"
            title="Reset to inherited value"
          >
            ↺
          </button>
        )}
      </span>
    );
  };

  const tabs: { id: InspectorTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'props', label: 'Content', icon: Sliders },
    { id: 'typography', label: 'Type', icon: Type },
    { id: 'layout', label: 'Layout', icon: Layout },
    { id: 'style', label: 'Style', icon: Palette },
    { id: 'binding', label: 'CMS', icon: Database },
  ];

  return (
    <aside className="w-80 border-l border-[#cfe3f7] bg-white flex flex-col h-full shrink-0 select-none">
      {/* Header: Element Title, Category Badge, Quick Actions */}
      <div className="p-3 border-b border-[#cfe3f7] bg-[#f4f9ff] flex items-center justify-between gap-2">
        <div className="overflow-hidden flex-1">
          <input
            type="text"
            value={selectedNode.name}
            onChange={(e) => onUpdateNodeName(selectedNode.id, e.target.value)}
            className="text-xs font-semibold text-[#0a3d73] bg-transparent hover:bg-white px-1.5 py-0.5 rounded border border-transparent hover:border-[#cfe3f7] w-full truncate focus:bg-white focus:border-[#0b6bcb] focus:outline-none"
          />
          <div className="flex items-center gap-1.5 px-1 mt-0.5">
            <span className="text-[10px] font-mono text-[#0b6bcb] uppercase tracking-wide">
              {selectedNode.type}
            </span>
            <span className="text-[10px] text-[#4a6382] font-mono">
              • {currentBreakpoint.toUpperCase()}
            </span>
            {hasBreakpointOverrides && (
              <span className="text-[9px] font-mono bg-amber-100 text-amber-700 px-1 py-0.2 rounded font-medium">
                overridden
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicateNode(selectedNode.id)}
            className="p-1.5 rounded hover:bg-[#e6f2ff] text-[#4a6382] hover:text-[#0a3d73] cursor-pointer"
            title="Duplicate Element (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteNode(selectedNode.id)}
            className="p-1.5 rounded hover:bg-red-50 text-[#4a6382] hover:text-red-600 cursor-pointer"
            title="Delete Element (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Breakpoint Cascade Notice */}
      {currentBreakpoint !== 'desktop' && (
        <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-800 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">Editing {currentBreakpoint} override</span>
          </div>
          {hasBreakpointOverrides && onResetBreakpointStyles && (
            <button
              type="button"
              onClick={() => onResetBreakpointStyles(selectedNode.id)}
              className="text-[10px] text-[#0b6bcb] hover:underline font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer"
              title="Reset all overrides for this breakpoint to inherit from desktop"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset to Inherited</span>
            </button>
          )}
        </div>
      )}

      {/* Tabs Switcher */}
      <div className="flex border-b border-[#cfe3f7] bg-white text-xs overflow-x-auto scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-2 text-center font-medium transition flex flex-col items-center gap-1 cursor-pointer shrink-0 ${
                isActive
                  ? 'border-b-2 border-[#0b6bcb] text-[#0b6bcb] font-semibold bg-[#f4f9ff]'
                  : 'text-[#4a6382] hover:text-[#0a3d73] hover:bg-[#f4f9ff]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[10px]">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'props' && (
          <ContentInspector
            selectedNode={selectedNode}
            activeStyles={activeStyles}
            handleStyleChange={handleStyleChange}
            handlePropChange={handlePropChange}
            onOpenMediaPicker={onOpenMediaPicker}
            pagesTree={pagesTree}
            rootNode={rootNode}
            siteId={siteId}
            siteSlug={siteSlug}
            onMoveToSite={onMoveToSite}
            onCreateSite={onCreateSite}
          />
        )}

        {activeTab === 'typography' && (
          <TypographyInspector
            selectedNode={selectedNode}
            activeStyles={activeStyles}
            handleStyleChange={handleStyleChange}
            renderOverrideDot={renderOverrideDot}
          />
        )}

        {activeTab === 'layout' && (
          <LayoutInspector
            selectedNode={selectedNode}
            activeStyles={activeStyles}
            handleStyleChange={handleStyleChange}
            renderOverrideDot={renderOverrideDot}
          />
        )}

        {activeTab === 'style' && (
          <StyleInspector
            selectedNode={selectedNode}
            activeStyles={activeStyles}
            handleStyleChange={handleStyleChange}
            renderOverrideDot={renderOverrideDot}
          />
        )}

        {activeTab === 'binding' && (
          <CmsInspector
            selectedNode={selectedNode}
            onUpdateNodeProps={onUpdateNodeProps}
          />
        )}
      </div>
    </aside>
  );
};
