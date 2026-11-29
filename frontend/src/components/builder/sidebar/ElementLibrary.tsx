import React, { useState, useRef } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { ELEMENT_REGISTRY, SECTION_TEMPLATES } from '../elements/registry';
import type { ElementCategory, ComponentNode } from '../../../types/builder';
import {
  Type,
  Heading as HeadingIcon,
  MousePointerClick,
  Image as ImageIcon,
  Video,
  Minus,
  MoveVertical,
  Square,
  Columns as ColumnsIcon,
  Grid as GridIcon,
  Layers,
  Quote,
  ListCollapse,
  FolderKanban,
  TextCursorInput,
  Send,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Globe,
} from 'lucide-react';
import { PagesDrawer } from './PagesDrawer';
import { MediaLibraryDrawer } from './MediaLibraryDrawer';
import type { PageHierarchyNode, Site } from '../../../types/site';
import type { MediaItem } from '../../../types/media';

interface ElementLibraryProps {
  rootNode: ComponentNode;
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
  onAddElement: (type: string) => void;
  onAddTemplate?: (templateId: string) => void;
  onMoveNode?: (id: string, direction: 'up' | 'down') => void;
  onToggleVisibility?: (id: string) => void;
  onToggleLock?: (id: string) => void;
  onInsertMedia?: (type: 'image' | 'video', media: MediaItem) => void;
  // Multi-page Site Props
  currentSite?: Site | null;
  sitesList?: Site[];
  activePageId?: string | null;
  pagesTree?: PageHierarchyNode[];
  onSelectPage?: (pageId: string) => void;
  onSelectSite?: (siteId: string) => void;
  onCreatePage?: (template: 'blank' | 'landing' | 'about' | 'contact') => void;
  onSetHomePage?: (pageId: string) => void;
  onToggleNav?: (pageId: string, currentShow: boolean) => void;
  onMarkReady?: (pageId: string, currentReady: boolean) => void;
  onDuplicatePage?: (pageId: string) => void;
  onDeletePage?: (pageId: string) => void;
  onOpenPageSettings?: (pageId: string) => void;
}

const CATEGORIES: Array<{ id: ElementCategory; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'basics', label: 'Basics', icon: Type },
  { id: 'layout', label: 'Layout', icon: Square },
  { id: 'content', label: 'Content', icon: FolderKanban },
  { id: 'forms', label: 'Forms', icon: TextCursorInput },
  { id: 'navigation', label: 'Nav', icon: Compass },
];

function getCategoryIcon(type: string) {
  switch (type) {
    case 'heading':
      return <HeadingIcon className="w-4 h-4 text-[#0b6bcb]" />;
    case 'text':
      return <Type className="w-4 h-4 text-[#0b6bcb]" />;
    case 'button':
      return <MousePointerClick className="w-4 h-4 text-[#0b6bcb]" />;
    case 'image':
      return <ImageIcon className="w-4 h-4 text-[#0b6bcb]" />;
    case 'video':
      return <Video className="w-4 h-4 text-[#0b6bcb]" />;
    case 'divider':
      return <Minus className="w-4 h-4 text-[#0b6bcb]" />;
    case 'spacer':
      return <MoveVertical className="w-4 h-4 text-[#0b6bcb]" />;
    case 'section':
    case 'container':
      return <Square className="w-4 h-4 text-[#0a3d73]" />;
    case 'columns':
      return <ColumnsIcon className="w-4 h-4 text-[#0a3d73]" />;
    case 'grid':
      return <GridIcon className="w-4 h-4 text-[#0a3d73]" />;
    case 'cards':
    case 'gallery':
      return <FolderKanban className="w-4 h-4 text-emerald-600" />;
    case 'testimonial':
      return <Quote className="w-4 h-4 text-emerald-600" />;
    case 'accordion':
    case 'tabs':
      return <ListCollapse className="w-4 h-4 text-emerald-600" />;
    case 'input':
    case 'textarea':
      return <TextCursorInput className="w-4 h-4 text-amber-600" />;
    case 'submit_button':
      return <Send className="w-4 h-4 text-amber-600" />;
    case 'navbar':
    case 'footer':
      return <Compass className="w-4 h-4 text-purple-600" />;
    default:
      return <Square className="w-4 h-4 text-[#4a6382]" />;
  }
}

/**
 * Count total elements recursively in the node tree.
 */
function countNodes(node?: ComponentNode): number {
  if (!node) return 0;
  let count = 1;
  if (node.children) {
    for (const child of node.children) {
      count += countNodes(child);
    }
  }
  return count;
}

/**
 * Draggable item card from the palette.
 * Tracks pointer movement to separate clean click from drag-and-drop.
 */
const PaletteCard: React.FC<{
  type: string;
  name: string;
  description: string;
  isTemplate?: boolean;
  onAdd: () => void;
}> = ({ type, name, description, isTemplate = false, onAdd }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { type, isTemplate },
  });

  const pointerPos = useRef({ x: 0, y: 0, moved: false });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onPointerDown={(e) => {
        pointerPos.current = { x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        if (
          Math.abs(e.clientX - pointerPos.current.x) > 5 ||
          Math.abs(e.clientY - pointerPos.current.y) > 5
        ) {
          pointerPos.current.moved = true;
        }
      }}
      onClick={(e) => {
        // Prevent click execution if user performed a drag-and-drop gesture
        if (pointerPos.current.moved || isDragging) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onAdd();
      }}
      className={`p-2.5 rounded-lg border border-[#cfe3f7] bg-white hover:border-[#0b6bcb] hover:bg-[#f4f9ff] transition shadow-2xs cursor-grab active:cursor-grabbing flex items-start gap-2.5 ${
        isDragging ? 'opacity-40 scale-95' : ''
      }`}
    >
      <div className={`p-1.5 rounded-md shrink-0 mt-0.5 ${isTemplate ? 'bg-amber-50 text-amber-600' : 'bg-[#e6f2ff]'}`}>
        {isTemplate ? <Sparkles className="w-4 h-4 text-amber-500" /> : getCategoryIcon(type)}
      </div>
      <div className="overflow-hidden flex-1">
        <div className="flex items-center gap-1.5">
          <h4 className="text-xs font-semibold text-[#0a3d73] truncate">{name}</h4>
          {isTemplate && (
            <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-amber-100 text-amber-700 font-medium">
              Ready-made
            </span>
          )}
        </div>
        <p className="text-[11px] text-[#4a6382] leading-tight line-clamp-1 mt-0.5">
          {description}
        </p>
      </div>
    </div>
  );
};

export const ElementLibrary: React.FC<ElementLibraryProps> = ({
  rootNode,
  selectedNodeId,
  onSelectNode,
  onAddElement,
  onAddTemplate,
  onMoveNode,
  onToggleVisibility,
  onToggleLock,
  onInsertMedia,
  currentSite = null,
  sitesList = [],
  activePageId = null,
  pagesTree = [],
  onSelectPage = () => {},
  onSelectSite = () => {},
  onCreatePage = () => {},
  onSetHomePage = () => {},
  onToggleNav = () => {},
  onMarkReady = () => {},
  onDuplicatePage = () => {},
  onDeletePage = () => {},
  onOpenPageSettings = () => {},
}) => {
  const [activeTab, setActiveTab] = useState<'pages' | 'elements' | 'media' | 'layers'>('elements');
  const [selectedCategory, setSelectedCategory] = useState<ElementCategory>('basics');

  const filteredElements = Object.values(ELEMENT_REGISTRY).filter(
    (el) => el.category === selectedCategory
  );

  const totalNodes = countNodes(rootNode);

  /**
   * Recursive tree branch for the Layers panel.
   */
  const renderLayerNode = (
    node: ComponentNode,
    depth: number = 0,
    canMoveUp: boolean = false,
    canMoveDown: boolean = false
  ): React.ReactNode => {
    const isSelected = selectedNodeId === node.id;
    const isRoot = node.id === rootNode?.id;

    return (
      <div key={node.id} className="space-y-0.5">
        <div
          onClick={() => onSelectNode(node.id)}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className={`flex items-center justify-between py-1.5 pr-1.5 rounded text-xs transition cursor-pointer group ${
            isSelected
              ? 'bg-[#e6f2ff] text-[#0b6bcb] font-semibold border-l-2 border-[#0b6bcb]'
              : 'text-[#4a6382] hover:bg-[#f4f9ff] hover:text-[#0a3d73]'
          }`}
        >
          <div className="flex items-center gap-1.5 truncate flex-1 mr-1">
            <span className="shrink-0">{getCategoryIcon(node.type)}</span>
            <span className="truncate">{node.name || node.type}</span>
            {node.isLocked && <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
            {node.isHidden && <EyeOff className="w-2.5 h-2.5 text-slate-400 shrink-0" />}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {/* Move Up / Down actions */}
            {!isRoot && onMoveNode && (
              <>
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveNode(node.id, 'up');
                  }}
                  title="Move Up"
                  className="p-0.5 text-[#4a6382] hover:text-[#0b6bcb] disabled:opacity-20 disabled:hover:text-[#4a6382] rounded"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveNode(node.id, 'down');
                  }}
                  title="Move Down"
                  className="p-0.5 text-[#4a6382] hover:text-[#0b6bcb] disabled:opacity-20 disabled:hover:text-[#4a6382] rounded"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </>
            )}

            {/* Toggle Visibility */}
            {onToggleVisibility && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(node.id);
                }}
                className="p-1 hover:text-[#0a3d73] rounded text-[#4a6382]"
                title={node.isHidden ? 'Show Element' : 'Hide Element'}
              >
                {node.isHidden ? <EyeOff className="w-3 h-3 text-slate-400" /> : <Eye className="w-3 h-3" />}
              </button>
            )}

            {/* Toggle Lock */}
            {onToggleLock && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLock(node.id);
                }}
                className="p-1 hover:text-[#0a3d73] rounded text-[#4a6382]"
                title={node.isLocked ? 'Unlock Element' : 'Lock Element'}
              >
                {node.isLocked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3 text-slate-400 hover:text-slate-600" />}
              </button>
            )}
          </div>
        </div>

        {node.children &&
          node.children.map((child, idx) =>
            renderLayerNode(
              child,
              depth + 1,
              idx > 0,
              idx < (node.children?.length ?? 0) - 1
            )
          )}
      </div>
    );
  };

  return (
    <aside className="w-72 border-r border-[#cfe3f7] bg-[#ffffff] flex flex-col h-full shrink-0 select-none">
      {/* Top Sidebar Switcher: Pages vs. Elements vs. Layers */}
      <div className="p-1.5 border-b border-[#cfe3f7] flex items-center gap-1 bg-[#f4f9ff]">
        <button
          type="button"
          onClick={() => setActiveTab('pages')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
            activeTab === 'pages'
              ? 'bg-white text-[#0b6bcb] shadow-2xs border border-[#cfe3f7]'
              : 'text-[#4a6382] hover:text-[#0a3d73]'
          }`}
          title="Website Pages Tree"
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>Pages {pagesTree.length > 0 ? `(${pagesTree.length})` : ''}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('elements')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
            activeTab === 'elements'
              ? 'bg-white text-[#0b6bcb] shadow-2xs border border-[#cfe3f7]'
              : 'text-[#4a6382] hover:text-[#0a3d73]'
          }`}
          title="Add Elements"
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>Elements</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
            activeTab === 'media'
              ? 'bg-white text-[#0b6bcb] shadow-2xs border border-[#cfe3f7]'
              : 'text-[#4a6382] hover:text-[#0a3d73]'
          }`}
          title="Media Library"
        >
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Media</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition cursor-pointer ${
            activeTab === 'layers'
              ? 'bg-white text-[#0b6bcb] shadow-2xs border border-[#cfe3f7]'
              : 'text-[#4a6382] hover:text-[#0a3d73]'
          }`}
          title="Component Layers"
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>Layers ({totalNodes})</span>
        </button>
      </div>

      {/* Tab 0: Pages Tree */}
      {activeTab === 'pages' && (
        <div className="flex-1 overflow-hidden">
          <PagesDrawer
            currentSite={currentSite}
            sitesList={sitesList}
            activePageId={activePageId}
            tree={pagesTree}
            onSelectPage={onSelectPage}
            onSelectSite={onSelectSite}
            onCreatePage={onCreatePage}
            onSetHomePage={onSetHomePage}
            onToggleNav={onToggleNav}
            onMarkReady={onMarkReady}
            onDuplicatePage={onDuplicatePage}
            onDeletePage={onDeletePage}
            onOpenPageSettings={onOpenPageSettings}
          />
        </div>
      )}

      {/* Tab 1: Element Library */}
      {activeTab === 'elements' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Category Tabs: 5-column icon+label grid */}
          <div className="grid grid-cols-5 gap-1 p-1.5 border-b border-[#cfe3f7] bg-[#f4f9ff]">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-md transition text-center cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0b6bcb] shadow-2xs font-semibold border border-[#cfe3f7]'
                      : 'text-[#4a6382] hover:text-[#0a3d73] hover:bg-white/60'
                  }`}
                  title={cat.id === 'navigation' ? 'Navigation' : cat.label}
                >
                  <Icon className={`w-3.5 h-3.5 mb-0.5 ${isActive ? 'text-[#0b6bcb]' : 'text-[#4a6382]'}`} />
                  <span className="text-[10px] leading-tight truncate w-full">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Draggable Component Cards */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* If Layout tab is selected, show Ready-Made Section Templates */}
            {selectedCategory === 'layout' && (
              <div className="space-y-2 mb-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0a3d73] px-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Ready-Made Section Templates</span>
                </div>
                <div className="space-y-1.5">
                  {SECTION_TEMPLATES.map((tmpl) => (
                    <PaletteCard
                      key={tmpl.id}
                      type={`template_${tmpl.id}`}
                      name={tmpl.name}
                      description={tmpl.description}
                      isTemplate={true}
                      onAdd={() => onAddTemplate?.(tmpl.id)}
                    />
                  ))}
                </div>
                <div className="h-px bg-[#cfe3f7] my-2" />
                <div className="text-[11px] font-semibold text-[#0a3d73] px-1">
                  Structural Primitives
                </div>
              </div>
            )}

            <div className="space-y-2">
              {filteredElements.map((el) => (
                <PaletteCard
                  key={el.type}
                  type={el.type}
                  name={el.name}
                  description={el.description}
                  onAdd={() => onAddElement(el.type)}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Media Library */}
      {activeTab === 'media' && (
        <div className="flex-1 overflow-hidden">
          <MediaLibraryDrawer
            onInsertNode={onInsertMedia}
          />
        </div>
      )}

      {/* Tab 3: Layers Tree */}
      {activeTab === 'layers' && (
        <div className="flex-1 overflow-y-auto p-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#4a6382] px-2 py-1 mb-1">
            <span>DOM Hierarchy</span>
            <span>{totalNodes} elements</span>
          </div>
          {rootNode ? (
            renderLayerNode(rootNode)
          ) : (
            <div className="text-xs text-[#4a6382] p-4 text-center">No nodes in page</div>
          )}
        </div>
      )}
    </aside>
  );
};
