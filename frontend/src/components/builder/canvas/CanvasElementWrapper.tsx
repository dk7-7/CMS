import React, { useState, useRef, useEffect } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { ComponentNode, Breakpoint, AlignmentGuide, ResizeHandlePosition, BoundingBox } from '../../../types/builder';
import { isContainerElement } from '../../../types/builder';
import { calculateSnapping, calculateResizeSnapping } from '../hooks/useSnapping';
import { Copy, Trash2, ArrowUp, ArrowDown, Move, Lock } from 'lucide-react';

interface CanvasElementWrapperProps {
  node: ComponentNode;
  parentPath?: Array<{ id: string; name: string }>;
  isSelected: boolean;
  currentBreakpoint: Breakpoint;
  otherBoxes: BoundingBox[];
  canvasWidth: number;
  canvasHeight: number;
  zoom?: number;
  onSelect: (id: string, e: React.MouseEvent) => void;
  onUpdateStyles: (id: string, newStyles: Record<string, any>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onLayerChange: (id: string, direction: 'forward' | 'backward') => void;
  onGuidesChange: (guides: AlignmentGuide[]) => void;
  onCtrlClickPage?: (pageId: string) => void;
  children: React.ReactNode;
}

const RESIZE_HANDLES: ResizeHandlePosition[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export const CanvasElementWrapper: React.FC<CanvasElementWrapperProps> = ({
  node,
  parentPath = [],
  isSelected,
  currentBreakpoint,
  otherBoxes,
  canvasWidth,
  canvasHeight,
  zoom = 100,
  onSelect,
  onUpdateStyles,
  onDuplicate,
  onDelete,
  onLayerChange,
  onGuidesChange,
  onCtrlClickPage,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isContainer = isContainerElement(node.type);
  const [isHovered, setIsHovered] = useState(false);
  const inverseScale = zoom > 0 ? 1 / (zoom / 100) : 1;
  const moveRaf = useRef<number | null>(null);
  const resizeRaf = useRef<number | null>(null);

  // Registered as droppable zone for library drags
  const { setNodeRef: setDropNodeRef, isOver } = useDroppable({
    id: `canvas-node-${node.id}`,
    data: {
      nodeId: node.id,
      isContainer,
      acceptsChildren: isContainer,
      nodeType: node.type,
    },
  });

  const handleRef = (el: HTMLDivElement | null) => {
    (containerRef as any).current = el;
    setDropNodeRef(el);
  };

  // Drag interaction state
  const [isDragging, setIsDragging] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 });

  // Resize interaction state
  const [activeResizeHandle, setActiveResizeHandle] = useState<ResizeHandlePosition | null>(null);
  const resizeStartPos = useRef({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0 });

  // Current element style overrides for active breakpoint
  const bpStyles = currentBreakpoint === 'mobile' && node.styles?.mobile
    ? { ...node.styles.desktop, ...node.styles.tablet, ...node.styles.mobile }
    : currentBreakpoint === 'tablet' && node.styles?.tablet
    ? { ...node.styles.desktop, ...node.styles.tablet }
    : node.styles?.desktop || {};

  // Extract initial numerical top if present for toolbar positioning
  const currentTop = parseFloat(String(bpStyles.top || '0')) || 0;

  // Determine if element is positioned near top of canvas/viewport (flip toolbar if no room)
  const [isNearTop, setIsNearTop] = useState(false);
  useEffect(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setIsNearTop(rect.top < 130 || currentTop < 36);
    }
  }, [currentTop, isSelected]);

  // -------------------------------------------------------------
  // Pointer-based Free Move
  // -------------------------------------------------------------
  const handleMovePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return; // Primary button only
    e.stopPropagation();
    e.preventDefault();

    if (!containerRef.current) return;

    // Calculate actual pixel position relative to offsetParent
    const el = containerRef.current;
    const parentEl = (el.offsetParent as HTMLElement) || el.parentElement;
    let initialLeft = 0;
    let initialTop = 0;

    if (parentEl) {
      const elRect = el.getBoundingClientRect();
      const parentRect = parentEl.getBoundingClientRect();
      initialLeft = elRect.left - parentRect.left;
      initialTop = elRect.top - parentRect.top;
    } else {
      initialLeft = el.offsetLeft;
      initialTop = el.offsetTop;
    }

    // If bpStyles already has absolute position and left/top, respect those
    if (bpStyles.position === 'absolute' && bpStyles.left !== undefined) {
      initialLeft = parseFloat(String(bpStyles.left)) || initialLeft;
      initialTop = parseFloat(String(bpStyles.top)) || initialTop;
    }

    // Capture rendered dimensions before moving so text does not collapse into a single vertical word column
    const renderedWidth = el.offsetWidth;
    const renderedHeight = el.offsetHeight;

    setIsDragging(true);
    dragStartPos.current = {
      x: e.clientX,
      y: e.clientY,
      left: initialLeft,
      top: initialTop,
      width: renderedWidth,
      height: renderedHeight,
    };

    // Lock position and preserve current width immediately
    el.style.position = 'absolute';
    el.style.left = `${initialLeft}px`;
    el.style.top = `${initialTop}px`;
    if (!bpStyles.width) {
      el.style.width = `${renderedWidth}px`;
    }

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleMovePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;

    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;

    const rawX = dragStartPos.current.left + dx;
    const rawY = dragStartPos.current.top + dy;

    const elWidth = dragStartPos.current.width || containerRef.current.offsetWidth || 100;
    const elHeight = dragStartPos.current.height || containerRef.current.offsetHeight || 40;

    if (moveRaf.current) cancelAnimationFrame(moveRaf.current);
    moveRaf.current = requestAnimationFrame(() => {
      if (!containerRef.current) return;
      // Snapping calculation
      const snap = calculateSnapping(
        rawX,
        rawY,
        elWidth,
        elHeight,
        otherBoxes,
        canvasWidth,
        canvasHeight
      );

      // Apply immediate transform on DOM ref for 60fps responsiveness
      containerRef.current.style.left = `${snap.x}px`;
      containerRef.current.style.top = `${snap.y}px`;
      onGuidesChange(snap.guides);
    });
  };

  const handleMovePointerUp = (_e: React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;
    setIsDragging(false);
    onGuidesChange([]);

    const finalLeft = containerRef.current.style.left;
    const finalTop = containerRef.current.style.top;
    const finalWidth = bpStyles.width || `${dragStartPos.current.width}px`;

    onUpdateStyles(node.id, {
      position: 'absolute',
      left: finalLeft,
      top: finalTop,
      width: finalWidth,
      maxWidth: bpStyles.maxWidth || '100%',
    });
  };

  // -------------------------------------------------------------
  // Pointer-based 8-Point Resizing
  // -------------------------------------------------------------
  const handleResizePointerDown = (handle: ResizeHandlePosition, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    if (!containerRef.current) return;

    setActiveResizeHandle(handle);
    const el = containerRef.current;
    const parentEl = (el.offsetParent as HTMLElement) || el.parentElement;
    let initialLeft = 0;
    let initialTop = 0;

    if (parentEl) {
      const elRect = el.getBoundingClientRect();
      const parentRect = parentEl.getBoundingClientRect();
      initialLeft = elRect.left - parentRect.left;
      initialTop = elRect.top - parentRect.top;
    } else {
      initialLeft = el.offsetLeft;
      initialTop = el.offsetTop;
    }

    if (bpStyles.position === 'absolute' && bpStyles.left !== undefined) {
      initialLeft = parseFloat(String(bpStyles.left)) || initialLeft;
      initialTop = parseFloat(String(bpStyles.top)) || initialTop;
    }

    resizeStartPos.current = {
      x: e.clientX,
      y: e.clientY,
      width: el.offsetWidth || 100,
      height: el.offsetHeight || 50,
      left: initialLeft,
      top: initialTop,
    };

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleResizePointerMove = (e: React.PointerEvent) => {
    if (!activeResizeHandle || !containerRef.current) return;

    const dx = e.clientX - resizeStartPos.current.x;
    const dy = e.clientY - resizeStartPos.current.y;

    let newWidth = resizeStartPos.current.width;
    let newHeight = resizeStartPos.current.height;
    let newLeft = resizeStartPos.current.left;
    let newTop = resizeStartPos.current.top;

    // East / West
    if (activeResizeHandle.includes('e')) {
      newWidth = resizeStartPos.current.width + dx;
    } else if (activeResizeHandle.includes('w')) {
      newWidth = resizeStartPos.current.width - dx;
      newLeft = resizeStartPos.current.left + dx;
    }

    // North / South
    if (activeResizeHandle.includes('s')) {
      newHeight = resizeStartPos.current.height + dy;
    } else if (activeResizeHandle.includes('n')) {
      newHeight = resizeStartPos.current.height - dy;
      newTop = resizeStartPos.current.top + dy;
    }

    // Aspect ratio locking when Shift is pressed
    if (e.shiftKey) {
      const ratio = resizeStartPos.current.width / resizeStartPos.current.height;
      if (Math.abs(dx) > Math.abs(dy)) {
        newHeight = newWidth / ratio;
      } else {
        newWidth = newHeight * ratio;
      }
    }

    const snapped = calculateResizeSnapping(newWidth, newHeight);

    if (resizeRaf.current) cancelAnimationFrame(resizeRaf.current);
    resizeRaf.current = requestAnimationFrame(() => {
      if (!containerRef.current) return;
      containerRef.current.style.width = `${snapped.width}px`;
      containerRef.current.style.height = `${snapped.height}px`;
      if (activeResizeHandle.includes('w')) containerRef.current.style.left = `${newLeft}px`;
      if (activeResizeHandle.includes('n')) containerRef.current.style.top = `${newTop}px`;
    });
  };

  const handleResizePointerUp = () => {
    if (!activeResizeHandle || !containerRef.current) return;
    setActiveResizeHandle(null);

    onUpdateStyles(node.id, {
      width: containerRef.current.style.width,
      height: containerRef.current.style.height,
      left: containerRef.current.style.left,
      top: containerRef.current.style.top,
    });
  };

  // Keyboard shortcut for delete/duplicate when selected
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isSelected) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        // Prevent deleting while typing in an input
        if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
        e.preventDefault();
        onDelete(node.id);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        onDuplicate(node.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSelected, node.id, onDelete, onDuplicate]);

  const getHandleCursor = (h: ResizeHandlePosition) => {
    switch (h) {
      case 'n':
      case 's':
        return 'ns-resize';
      case 'e':
      case 'w':
        return 'ew-resize';
      case 'ne':
      case 'sw':
        return 'nesw-resize';
      case 'nw':
      case 'se':
        return 'nwse-resize';
    }
  };

  const getHandlePositionStyles = (h: ResizeHandlePosition): React.CSSProperties => {
    switch (h) {
      case 'nw':
        return { top: '-5px', left: '-5px' };
      case 'n':
        return { top: '-5px', left: 'calc(50% - 5px)' };
      case 'ne':
        return { top: '-5px', right: '-5px' };
      case 'e':
        return { top: 'calc(50% - 5px)', right: '-5px' };
      case 'se':
        return { bottom: '-5px', right: '-5px' };
      case 's':
        return { bottom: '-5px', left: 'calc(50% - 5px)' };
      case 'sw':
        return { bottom: '-5px', left: '-5px' };
      case 'w':
        return { top: 'calc(50% - 5px)', left: '-5px' };
    }
  };

  return (
    <div
      ref={handleRef}
      id={`canvas-el-${node.id}`}
      tabIndex={0}
      role="region"
      aria-label={`${node.name || node.type} canvas element`}
      aria-selected={isSelected}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey) {
          const link = node.props?.link;
          if (link && link.type === 'page' && link.pageId && onCtrlClickPage) {
            e.preventDefault();
            e.stopPropagation();
            onCtrlClickPage(link.pageId);
            return;
          }
        }
        onSelect(node.id, e);
      }}
      onMouseEnter={(e) => {
        e.stopPropagation();
        setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelect(node.id, e as any);
        }
      }}
      className={`group relative transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6bcb] focus-visible:ring-offset-2 ${
        node.isHidden ? 'opacity-35 saturate-50' : ''
      } ${
        isSelected
          ? 'outline-2 outline-[#0b6bcb] outline-offset-1 z-30'
          : isOver && isContainer
          ? 'outline-2 outline-[#0b6bcb] bg-[#0b6bcb]/5 ring-4 ring-[#bae6fd]/50 z-20'
          : 'hover:outline-1 hover:outline-dashed hover:outline-[#0b6bcb] hover:outline-offset-1'
      }`}
      style={{
        position: bpStyles.position || 'relative',
        left: bpStyles.left,
        top: bpStyles.top,
        width: bpStyles.width,
        height: bpStyles.height,
        zIndex: bpStyles.zIndex,
      }}
    >
      {/* Drop Insertion Line for Leaf Elements */}
      {isOver && !isContainer && (
        <div className="absolute -bottom-1.5 left-0 right-0 h-1 bg-[#0b6bcb] rounded-full z-50 pointer-events-none shadow-md animate-pulse" />
      )}

      {/* Hover Element Name Tag (when hovered and not selected, inverse scaled) */}
      {isHovered && !isSelected && (
        <div
          className="absolute z-50 pointer-events-none select-none transition-opacity duration-150"
          style={{
            left: 0,
            ...(isNearTop
              ? { top: '4px', left: '4px', transformOrigin: 'top left' }
              : { bottom: 'calc(100% + 4px)', transformOrigin: 'bottom left' }),
            transform: `scale(${inverseScale})`,
          }}
        >
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0a3d73] text-white text-[10px] font-mono shadow-md whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
            <span>{node.name || node.type}</span>
          </div>
        </div>
      )}

      {/* Selected Controls Overlay: Breadcrumbs & Actions (inverse scaled) */}
      {isSelected && (
        <div
          className="absolute z-50 select-none pointer-events-none"
          style={{
            left: 0,
            ...(isNearTop
              ? { top: '4px', left: '4px', transformOrigin: 'top left' }
              : { bottom: 'calc(100% + 4px)', transformOrigin: 'bottom left' }),
            transform: `scale(${inverseScale})`,
          }}
        >
          <div className="flex items-center gap-1 bg-[#0a3d73] text-white px-2 py-0.5 rounded-md shadow-lg pointer-events-auto text-[10px] font-mono whitespace-nowrap border border-[#1d3d66]">
            {/* Breadcrumb Path */}
            <div className="flex items-center gap-1 pr-1.5 border-r border-[#1d3d66]">
              {parentPath.map((p, idx) => (
                <span
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(p.id, e);
                  }}
                  className="hover:underline cursor-pointer opacity-75 hover:opacity-100"
                >
                  {p.name} ›
                </span>
              ))}
              <span className="font-semibold text-[#38bdf8]">{node.name || node.type}</span>
            </div>

            {/* Free Move Handle or Locked Indicator */}
            {node.isLocked ? (
              <div
                title="Element is Locked against dragging"
                className="p-0.5 rounded flex items-center bg-amber-500/20 text-amber-300"
              >
                <Lock className="w-3 h-3 text-amber-300" />
              </div>
            ) : (
              <div
                onPointerDown={handleMovePointerDown}
                onPointerMove={handleMovePointerMove}
                onPointerUp={handleMovePointerUp}
                title="Drag to Free Position"
                className="p-0.5 hover:bg-[#1d3d66] rounded cursor-grab active:cursor-grabbing flex items-center"
              >
                <Move className="w-3 h-3 text-[#38bdf8]" />
              </div>
            )}

            {/* Duplicate */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(node.id);
              }}
              title="Duplicate (Ctrl+D)"
              className="p-0.5 hover:bg-[#1d3d66] rounded cursor-pointer"
            >
              <Copy className="w-3 h-3 text-slate-300 hover:text-white" />
            </button>

            {/* Layer Forward */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLayerChange(node.id, 'forward');
              }}
              title="Bring Forward"
              className="p-0.5 hover:bg-[#1d3d66] rounded cursor-pointer"
            >
              <ArrowUp className="w-3 h-3 text-slate-300 hover:text-white" />
            </button>

            {/* Layer Backward */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLayerChange(node.id, 'backward');
              }}
              title="Send Backward"
              className="p-0.5 hover:bg-[#1d3d66] rounded cursor-pointer"
            >
              <ArrowDown className="w-3 h-3 text-slate-300 hover:text-white" />
            </button>

            {/* Delete */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.id);
              }}
              title="Delete (Del)"
              className="p-0.5 hover:bg-red-600/50 rounded cursor-pointer text-red-300 hover:text-red-100"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 8 Resize Handles (only when selected and not locked) */}
      {isSelected && !node.isLocked &&
        RESIZE_HANDLES.map((handle) => (
          <div
            key={handle}
            onPointerDown={(e) => handleResizePointerDown(handle, e)}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            style={{
              ...getHandlePositionStyles(handle),
              cursor: getHandleCursor(handle),
            }}
            className="absolute w-2.5 h-2.5 bg-white border-2 border-[#0b6bcb] rounded-2xs shadow-xs z-50 hover:bg-[#0b6bcb] transition-colors"
          />
        ))}

      {/* Actual Element Content */}
      {children}
    </div>
  );
};