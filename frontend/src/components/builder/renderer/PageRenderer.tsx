import React from 'react';
import type { PageJSONTree, Breakpoint } from '../../../types/builder';
import type { PageHierarchyNode } from '../../../types/site';
import { ElementRenderer } from './ElementRenderer';

interface PageRendererProps {
  page: PageJSONTree;
  currentBreakpoint?: Breakpoint;
  isPreview?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string, e: React.MouseEvent) => void;
  dataContext?: Record<string, any>;
  className?: string;
  pagesTree?: PageHierarchyNode[];
  siteSlug?: string;
  currentPageId?: string;
  currentPagePath?: string;
  onNavigatePage?: (pageId: string) => void;
  mode?: 'builder' | 'preview' | 'public';
}

export const PageRenderer: React.FC<PageRendererProps> = ({
  page,
  currentBreakpoint = 'desktop',
  isPreview = false,
  selectedNodeId,
  onSelectNode,
  dataContext,
  className = '',
  pagesTree = [],
  siteSlug = '',
  currentPageId,
  currentPagePath,
  onNavigatePage,
  mode,
}) => {
  if (!page || !page.root) {
    return (
      <div className="p-8 text-center text-xs text-[#4a6382] bg-white rounded-lg border border-[#cfe3f7]">
        Empty Page. Start by adding elements from the library.
      </div>
    );
  }

  return (
    <div className={`w-full min-h-screen bg-white ${className}`}>
      <ElementRenderer
        node={page.root}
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
        mode={mode}
      />
    </div>
  );
};
