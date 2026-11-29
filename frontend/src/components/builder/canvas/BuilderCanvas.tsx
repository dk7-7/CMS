import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { PageJSONTree, ComponentNode, Breakpoint, AlignmentGuide, BoundingBox, FrameDimension } from '../../../types/builder';
import { DEFAULT_FRAME, isContainerElement } from '../../../types/builder';
import { CanvasElementWrapper } from './CanvasElementWrapper';
import { ElementRenderer } from '../renderer/ElementRenderer';
import { SnapGuidesOverlay } from './SnapGuidesOverlay';
import { ZoomIn, ZoomOut, Minimize2, Plus, Globe, UploadCloud, Loader2, Image as ImageIcon, Video as VideoIcon } from 'lucide-react';
import type { SiteBlock, PageHierarchyNode } from '../../../types/site';

interface BuilderCanvasProps {
  page: PageJSONTree;
  currentBreakpoint: Breakpoint;
  currentFrame?: FrameDimension;
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  onUpdateNodeStyles: (id: string, styles: Record<string, any>) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onLayerChange: (id: string, direction: 'forward' | 'backward') => void;
  onAddSection?: () => void;
  onDropFiles?: (files: FileList, targetContainerId?: string, position?: { x: number; y: number }) => void;
  uploadingPlaceholder?: { id: string; name: string; percent: number; kind: 'image' | 'video' } | null;
  isPreview?: boolean;
  headerBlock?: SiteBlock | null;
  footerBlock?: SiteBlock | null;
  blockOverrides?: Record<string, string>;
  onFocusBlock?: (blockId: string) => void;
  onCtrlClickPage?: (pageId: string) => void;
  pagesTree?: PageHierarchyNode[];
  siteSlug?: string;
  currentPageId?: string;
  currentPagePath?: string;
  onNavigatePage?: (pageId: string) => void;
}

export const BuilderCanvas: React.FC<BuilderCanvasProps> = ({
  page,
  currentBreakpoint,
  currentFrame = DEFAULT_FRAME,
  selectedNodeId,
  onSelectNode,
  onUpdateNodeStyles,
  onDuplicateNode,
  onDeleteNode,
  onLayerChange,
  onAddSection,
  onDropFiles,
  uploadingPlaceholder,
  isPreview = false,
  headerBlock = null,
  footerBlock = null,
  blockOverrides = {},
  onFocusBlock,
  onCtrlClickPage,
  pagesTree = [],
  siteSlug = '',
  currentPageId,
  currentPagePath,
  onNavigatePage,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const outerContainerRef = useRef<HTMLDivElement>(null);

  // Droppable canvas root zone
  const { setNodeRef, isOver } = useDroppable({
    id: 'builder-canvas-root',
    disabled: isPreview,
    data: {
      type: 'canvas-root',
      acceptsChildren: true,
      nodeId: page.root?.id,
    },
  });

  const frameWidth = currentFrame.width;
  const frameHeight = currentFrame.height;

  // Auto fit to screen: z = min((canvasWidth - 64) / frameWidth, (canvasHeight - 64) / frameHeight), capped at 1
  const handleFitToScreen = useCallback(() => {
    if (!outerContainerRef.current) return;
    const canvasWidth = outerContainerRef.current.clientWidth;
    const canvasHeight = outerContainerRef.current.clientHeight;
    if (canvasWidth <= 0 || canvasHeight <= 0) return;

    const ratioX = (canvasWidth - 64) / frameWidth;
    const ratioY = (canvasHeight - 64) / frameHeight;
    const fitRatio = Math.min(ratioX, ratioY);
    const z = Math.min(1.0, Math.max(0.2, fitRatio));
    setZoom(Math.floor(z * 100));
  }, [frameWidth, frameHeight]);

  // Adjust zoom automatically on frame/breakpoint change on open
  useEffect(() => {
    handleFitToScreen();
  }, [handleFitToScreen]);

  // Ctrl + mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 5 : -5;
      setZoom((prev) => Math.min(200, Math.max(25, prev + delta)));
    }
  };

  // Desktop drag and drop files onto canvas
  const [isDesktopDragging, setIsDesktopDragging] = useState(false);
  const [desktopTargetId, setDesktopTargetId] = useState<string | null>(null);

  const handleDesktopDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      setIsDesktopDragging(true);

      const targetEl = document.elementFromPoint(e.clientX, e.clientY);
      const containerEl = targetEl?.closest('[data-container-id]');
      const containerId = containerEl ? containerEl.getAttribute('data-container-id') : page.root?.id;
      setDesktopTargetId(containerId || null);
    }
  };

  const handleDesktopDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDesktopDragging(false);
    setDesktopTargetId(null);
  };

  const handleDesktopDrop = (e: React.DragEvent) => {
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setIsDesktopDragging(false);

      if (onDropFiles) {
        // Calculate 8px snapped position relative to canvas
        const canvasRect = canvasViewportRef.current?.getBoundingClientRect();
        let posX = 0;
        let posY = 0;
        if (canvasRect) {
          const rawX = (e.clientX - canvasRect.left) / (zoom / 100);
          const rawY = (e.clientY - canvasRect.top) / (zoom / 100);
          posX = Math.round(rawX / 8) * 8;
          posY = Math.round(rawY / 8) * 8;
        }

        onDropFiles(e.dataTransfer.files, desktopTargetId || page.root?.id, { x: posX, y: posY });
      }
      setDesktopTargetId(null);
    }
  };

  // Collect bounding boxes of elements for alignment snapping
  const getCanvasElementBoxes = (): BoundingBox[] => {
    if (!canvasViewportRef.current) return [];
    const elements = canvasViewportRef.current.querySelectorAll('[id^="canvas-el-"]');
    const boxes: BoundingBox[] = [];
    elements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const parentRect = canvasViewportRef.current!.getBoundingClientRect();
      boxes.push({
        x: (rect.left - parentRect.left) / (zoom / 100),
        y: (rect.top - parentRect.top) / (zoom / 100),
        width: rect.width / (zoom / 100),
        height: rect.height / (zoom / 100),
      });
    });
    return boxes;
  };

  /**
   * Recursively render canvas element nodes with selection & handles.
   * Container elements render interactive children INSIDE their DOM elements.
   */
  const renderInteractiveNode = (
    node: ComponentNode,
    parentPath: Array<{ id: string; name: string }> = []
  ): React.ReactNode => {
    const isSelected = selectedNodeId === node.id;
    const currentPath = [...parentPath, { id: node.id, name: node.name || node.type }];
    const isContainer = isContainerElement(node.type);

    return (
      <CanvasElementWrapper
        key={node.id}
        node={node}
        parentPath={parentPath}
        isSelected={isSelected}
        currentBreakpoint={currentBreakpoint}
        otherBoxes={getCanvasElementBoxes()}
        canvasWidth={frameWidth}
        canvasHeight={frameHeight}
        zoom={zoom}
        onSelect={(id, e) => {
          e.stopPropagation();
          onSelectNode(id);
        }}
        onUpdateStyles={onUpdateNodeStyles}
        onDuplicate={onDuplicateNode}
        onDelete={onDeleteNode}
        onLayerChange={onLayerChange}
        onGuidesChange={setGuides}
        onCtrlClickPage={onCtrlClickPage}
      >
        <ElementRenderer
          node={node}
          currentBreakpoint={currentBreakpoint}
          isPreview={false}
          selectedNodeId={selectedNodeId}
          isEditorChild={true}
          pagesTree={pagesTree}
          siteSlug={siteSlug}
          currentPageId={currentPageId}
          currentPagePath={currentPagePath}
          onNavigatePage={onNavigatePage}
        >
          {isContainer && node.children && node.children.length > 0 ? (
            node.children.map((child) => renderInteractiveNode(child, currentPath))
          ) : isContainer && (!node.children || node.children.length === 0) ? (
            <div className="w-full py-8 border-2 border-dashed border-[#cfe3f7] rounded-xl text-center text-xs text-[#4a6382] flex flex-col items-center justify-center gap-1.5 bg-[#f4f9ff]/40 my-2 select-none">
              <Plus className="w-4 h-4 text-[#0b6bcb]" />
              <span>Drop elements into this {node.name || node.type}</span>
            </div>
          ) : undefined}
        </ElementRenderer>
      </CanvasElementWrapper>
    );
  };

  return (
    <div
      ref={outerContainerRef}
      onWheel={handleWheel}
      className="flex-1 relative overflow-auto bg-[#e6ecf2] flex flex-col items-center select-none p-6"
      onClick={() => onSelectNode(null)}
    >
      {/* Top Floating Canvas Toolbar: Zoom & Fit to Screen */}
      <div className="sticky top-0 self-end mr-2 z-30 flex items-center gap-1 p-1 rounded-lg bg-white/95 border border-[#cfe3f7] shadow-sm backdrop-blur-xs text-xs mb-3">
        <button
          type="button"
          onClick={() => setZoom((prev) => Math.max(30, prev - 10))}
          className="p-1.5 rounded hover:bg-[#e6f2ff] text-[#4a6382] hover:text-[#0a3d73] transition cursor-pointer"
          title="Zoom Out (-10%)"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-1 text-[11px] font-mono text-[#0a3d73] font-semibold min-w-[38px] text-center">
          {zoom}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((prev) => Math.min(200, prev + 10))}
          className="p-1.5 rounded hover:bg-[#e6f2ff] text-[#4a6382] hover:text-[#0a3d73] transition cursor-pointer"
          title="Zoom In (+10%)"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <div className="w-[1px] h-4 bg-[#cfe3f7] mx-0.5" />
        <button
          type="button"
          onClick={handleFitToScreen}
          className="px-2 py-1 rounded hover:bg-[#e6f2ff] text-[#4a6382] hover:text-[#0a3d73] text-[11px] font-medium transition cursor-pointer flex items-center gap-1"
          title="Fit Canvas to Viewport"
        >
          <Minimize2 className="w-3 h-3 text-[#0b6bcb]" />
          <span>Fit</span>
        </button>
        <button
          type="button"
          onClick={() => setZoom(100)}
          className="px-2 py-1 rounded hover:bg-[#e6f2ff] text-[#4a6382] hover:text-[#0a3d73] text-[11px] font-medium transition cursor-pointer"
          title="Reset Zoom to 100%"
        >
          <span>100%</span>
        </button>
      </div>

      {/* Scaled Frame Container: Exact footprint prevents spurious scrollbars */}
      <div
        className="flex flex-col items-center justify-start my-auto transition-all duration-150 shrink-0"
        style={{
          width: `${Math.round(frameWidth * (zoom / 100))}px`,
          minHeight: `${Math.round(frameHeight * (zoom / 100))}px`,
        }}
      >
        {/* Frame Label Above Device Frame */}
        <div className="mb-2 w-full flex items-center justify-between text-xs text-[#4a6382] font-mono select-none px-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#0a3d73]">{currentFrame.name}</span>
            <span className="bg-white border border-[#cfe3f7] px-2 py-0.5 rounded text-[11px] text-[#0b6bcb] font-medium shadow-2xs">
              {currentFrame.width} × {currentFrame.height}
            </span>
            <span className="text-[11px] text-[#4a6382] bg-white px-1.5 py-0.5 rounded border border-[#cfe3f7]">
              {currentFrame.aspectRatio}
            </span>
          </div>
          <span className="text-[11px] text-[#71879d] hidden sm:inline">
            Design size stays {currentFrame.width}×{currentFrame.height} ({zoom}% scale)
          </span>
        </div>

        {/* Device-like Rounded Rectangle Frame */}
        <div
          ref={setNodeRef}
          id="page-frame-viewport"
          onDragOver={handleDesktopDragOver}
          onDragLeave={handleDesktopDragLeave}
          onDrop={handleDesktopDrop}
          style={{
            width: `${frameWidth}px`,
            minHeight: `${frameHeight}px`,
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            '--frame-w': `${frameWidth}px`,
            '--frame-h': `${frameHeight}px`,
          } as React.CSSProperties}
          className={`bg-white rounded-2xl shadow-2xl transition-all duration-200 border relative flex flex-col ${
            isDesktopDragging
              ? 'ring-4 ring-[#0b6bcb] ring-dashed border-[#0b6bcb] bg-blue-50/20'
              : isOver
              ? 'ring-4 ring-[#38bdf8] border-[#0b6bcb]'
              : 'border-[#cfe3f7]'
          }`}
        >
          {/* Snap Guides Overlay */}
          <SnapGuidesOverlay guides={guides} />

          {/* Desktop File Drop Hint Overlay */}
          {isDesktopDragging && (
            <div className="absolute inset-0 z-40 bg-[#0a3d73]/10 backdrop-blur-[1px] flex flex-col items-center justify-center pointer-events-none rounded-2xl border-2 border-dashed border-[#0b6bcb]">
              <div className="bg-white/95 px-5 py-3 rounded-2xl shadow-lg border border-[#cfe3f7] flex items-center gap-3">
                <UploadCloud className="w-6 h-6 text-[#0b6bcb] animate-bounce" />
                <div>
                  <p className="text-xs font-bold text-[#0a3d73]">Drop image or video here</p>
                  <p className="text-[10px] text-[#4a6382]">Snaps to 8px grid inside container</p>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Document Node Tree */}
          <div ref={canvasViewportRef} className="w-full flex-1 relative flex flex-col">
            {/* Global Header Framing */}
            {headerBlock && blockOverrides?.header !== 'hidden' && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (onFocusBlock) onFocusBlock(headerBlock.id);
                }}
                className="w-full relative group transition-all duration-150 border-2 border-dashed border-[#0b6bcb]/60 hover:border-[#0b6bcb] bg-[#f4f9ff]/40 p-1 mb-2 rounded-t-xl cursor-pointer"
                title="Global Header: Click to inspect shared block"
              >
                <div className="absolute top-2 left-2 z-30 flex items-center gap-1.5 bg-[#0b6bcb] text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs select-none">
                  <Globe className="w-3 h-3" />
                  <span>Global Header — Shared across site</span>
                </div>
                {headerBlock.json_tree?.root ? (
                  <ElementRenderer
                    node={headerBlock.json_tree.root}
                    currentBreakpoint={currentBreakpoint}
                  />
                ) : (
                  <div className="py-6 text-center text-xs text-[#0b6bcb] font-medium">
                    Global Header Block
                  </div>
                )}
              </div>
            )}

            {page.root ? (
              renderInteractiveNode(page.root)
            ) : (
              <div className="p-12 text-center text-xs text-[#4a6382]">
                Drag elements from the Element Library on the left to begin designing your page.
              </div>
            )}

            {/* Uploading Placeholder Progress Ring */}
            {uploadingPlaceholder && (
              <div className="w-full my-4 p-6 border-2 border-dashed border-[#0b6bcb] rounded-2xl bg-[#e6f2ff]/40 flex flex-col items-center justify-center gap-3 animate-pulse">
                <div className="relative w-14 h-14 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-[#cfe3f7]"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-[#0b6bcb] transition-all duration-150"
                      strokeDasharray={`${uploadingPlaceholder.percent}, 100`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <span className="absolute text-xs font-mono font-bold text-[#0a3d73]">
                    {uploadingPlaceholder.percent}%
                  </span>
                </div>
                <div className="text-center">
                  <p className="text-xs font-semibold text-[#0a3d73] flex items-center gap-1.5 justify-center">
                    {uploadingPlaceholder.kind === 'video' ? (
                      <VideoIcon className="w-3.5 h-3.5 text-[#0b6bcb]" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 text-[#0b6bcb]" />
                    )}
                    Uploading {uploadingPlaceholder.name}...
                  </p>
                  <p className="text-[10px] text-[#4a6382]">Generating responsive variants & security check</p>
                </div>
              </div>
            )}

            {/* Empty Drop Zone below Hero */}
            <div
              className="w-full my-6 py-10 px-4 border-2 border-dashed border-[#cfe3f7] hover:border-[#0b6bcb] rounded-xl text-center flex flex-col items-center justify-center gap-2 bg-[#f4f9ff]/50 hover:bg-[#f4f9ff] text-[#4a6382] transition-colors cursor-pointer group select-none"
              onClick={(e) => {
                e.stopPropagation();
                if (onAddSection) onAddSection();
              }}
            >
              <div className="w-8 h-8 rounded-full bg-white border border-[#cfe3f7] flex items-center justify-center text-[#0b6bcb] shadow-xs group-hover:scale-110 transition-transform">
                <Plus className="w-4 h-4" />
              </div>
              <div className="text-xs font-semibold text-[#0a3d73]">Drop a section here or click to add</div>
              <div className="text-[11px] text-[#4a6382]">Add more sections to build out your full page layout</div>
            </div>

            {/* Global Footer Framing */}
            {footerBlock && blockOverrides?.footer !== 'hidden' && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (onFocusBlock) onFocusBlock(footerBlock.id);
                }}
                className="w-full relative group transition-all duration-150 border-2 border-dashed border-[#0b6bcb]/60 hover:border-[#0b6bcb] bg-[#f4f9ff]/40 p-1 mt-4 rounded-b-xl cursor-pointer"
                title="Global Footer: Click to inspect shared block"
              >
                <div className="absolute top-2 left-2 z-30 flex items-center gap-1.5 bg-[#0b6bcb] text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs select-none">
                  <Globe className="w-3 h-3" />
                  <span>Global Footer — Shared across site</span>
                </div>
                {footerBlock.json_tree?.root ? (
                  <ElementRenderer
                    node={footerBlock.json_tree.root}
                    currentBreakpoint={currentBreakpoint}
                  />
                ) : (
                  <div className="py-6 text-center text-xs text-[#0b6bcb] font-medium">
                    Global Footer Block
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
