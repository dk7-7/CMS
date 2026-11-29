# Aether CMS — Visual Page Architecture & Operational Guide

This document provides a comprehensive technical and functional explanation of **Visual Pages** in Aether CMS. It details how visual pages are structured, stored, edited in the visual builder, and rendered to live public audiences.

---

## 1. Executive Summary & Paradigm

In Aether CMS, content is divided into two distinct pipelines:
1. **Editorial Articles (`content_type = 'article'`)**: Text-first journalistic content written in Markdown, processed through Google ADK AI agents, verified at editorial approval gates, and rendered within a disciplined 720px typographic column.
2. **Visual Pages (`content_type = 'page'`)**: Layout-first web experiences designed visually with drag-and-drop elements, responsive breakpoints (Desktop, Tablet, Mobile), 8-point resize handles, magnetic snapping guides, and dynamic CMS collection bindings.

Visual Pages are edited at the dedicated path [`/admin/builder`](file:///c:/Users/dilip/Downloads/CMS/frontend/src/pages/PageBuilderPage.tsx) and served to public audiences at [`/pages/:slug`](file:///c:/Users/dilip/Downloads/CMS/frontend/src/pages/PublicPageView.tsx).

---

## 2. High-Level Architecture

The following diagram illustrates the lifecycle of a Visual Page from creation to public delivery:

```mermaid
flowchart TD
    subgraph Authoring ["Editor / Visual Builder (/admin/builder)"]
        Palette["Element Library / Palette"] -->|Drag & Drop| Canvas["Builder Canvas (WYSIWYG)"]
        Canvas -->|Selection| Inspector["Properties Inspector (6 Tabs)"]
        Inspector -->|Update Styles/Props| State["useBuilderHistory (Undo/Redo Stack)"]
        State -->|Auto-sync| Layers["Layers Tree (Reorder/Lock)"]
        State -->|1.5s Debounce| Autosave["useAutosave Hook"]
    end

    subgraph Backend ["FastAPI & Database Layer"]
        Autosave -->|POST/PUT /api/v1/pages| PageAPI["PageService & FastAPI Router"]
        PageAPI -->|Store JSON Tree| Postgres[("Supabase / PostgreSQL\ncontent table")]
        PageAPI -->|Create Snapshot| History[("revisions table\nVersion History")]
    end

    subgraph PublicRuntime ["Public Delivery (/pages/:slug)"]
        Visitor["Site Visitor"] -->|GET /pages/:slug| PublicRoute["PublicPageView.tsx"]
        PublicRoute -->|Fetch JSON Tree| PageAPI
        PublicRoute -->|Resolve Bindings| CmsResolver["CMS Collection Resolver"]
        CmsResolver -->|Render Clean HTML| PageRenderer["PageRenderer.tsx Runtime"]
    end
```

---

## 3. Data Model: The Component Tree (`PageJSONTree`)

A Visual Page is serialized and stored as a recursive JSON tree. It separates component hierarchy, content properties, responsive style cascades, and dynamic CMS bindings.

### Core TypeScript Interface

```typescript
export interface PageJSONTree {
  version: string;             // Schema version (e.g., '1.0.0')
  meta?: PageMeta;             // SEO metadata (title, slug, description, ogImage)
  root: ComponentNode;         // Root layout container (Section)
}

export interface ComponentNode {
  id: string;                  // Unique UUID (e.g., "node_9a8f21")
  type: ElementType;           // Element type identifier
  name: string;                // Human-readable layer label ("Hero Heading")
  category: 'layout' | 'basic' | 'media' | 'content' | 'forms';
  props: Record<string, any>;  // Component-specific content (text, src, href, level)
  styles: ResponsiveStyles;    // Cascading breakpoint styles
  bindings?: Record<string, string>; // Dynamic CMS field mappings
  children?: ComponentNode[];  // Recursive nested children
  isLocked?: boolean;          // Prevents canvas drag/resize
  isHidden?: boolean;          // Toggles canvas visibility & rendering
}

export interface ResponsiveStyles {
  desktop: Record<string, any>; // Base styles applied to 1280px+ viewports
  tablet?: Record<string, any>;  // Overrides applied at 768px viewport
  mobile?: Record<string, any>;  // Overrides applied at 375px viewport
}
```

### Complete Page JSON Example

```json
{
  "version": "1.0.0",
  "meta": {
    "title": "Product Landing",
    "slug": "product-landing",
    "description": "Next-generation visual experience built in Aether CMS."
  },
  "root": {
    "id": "root-section",
    "type": "section",
    "name": "Hero Section",
    "category": "layout",
    "props": { "tag": "section" },
    "styles": {
      "desktop": {
        "minHeight": "600px",
        "backgroundColor": "#f4f9ff",
        "paddingTop": "80px",
        "paddingBottom": "80px",
        "display": "flex",
        "flexDirection": "column",
        "alignItems": "center",
        "gap": "24px"
      },
      "mobile": {
        "paddingTop": "40px",
        "paddingBottom": "40px",
        "gap": "16px"
      }
    },
    "children": [
      {
        "id": "hero-heading-1",
        "type": "heading",
        "name": "Hero Title",
        "category": "basic",
        "props": {
          "text": "Build Exceptional Web Experiences with Speed",
          "level": 1
        },
        "styles": {
          "desktop": {
            "fontSize": "56px",
            "fontWeight": "800",
            "color": "#0a3d73",
            "textAlign": "center"
          },
          "mobile": {
            "fontSize": "32px"
          }
        }
      },
      {
        "id": "hero-cta-btn",
        "type": "button",
        "name": "Primary CTA",
        "category": "basic",
        "props": {
          "label": "Get Started",
          "variant": "primary",
          "href": "/articles"
        },
        "styles": {
          "desktop": {
            "backgroundColor": "#0b6bcb",
            "color": "#ffffff",
            "borderRadius": "8px",
            "paddingTop": "12px",
            "paddingBottom": "12px",
            "paddingLeft": "28px",
            "paddingRight": "28px"
          }
        }
      }
    ]
  }
}
```

---

## 4. Visual Builder Engine: Component Breakdown

The Visual Page Builder application is located at `frontend/src/components/builder/` and is divided into modular subsystems:

```
frontend/src/components/builder/
├── canvas/
│   ├── BuilderCanvas.tsx         # Viewport scaling, guidelines, dropzones
│   └── CanvasElementWrapper.tsx  # Handles, drag-move, resizing, accessibility
├── properties/                   # Modular sub-inspectors (Distilled architecture)
│   ├── PropertiesPanel.tsx       # Inspector orchestrator & tab controller
│   ├── PageProperties.tsx        # Global page settings, SEO & URL slug
│   ├── ContentInspector.tsx      # Element-specific props (text, src, links)
│   ├── TypographyInspector.tsx   # Font family, type scale, weight, alignment
│   ├── LayoutInspector.tsx       # In-flow vs Freeform canvas toggle, dimensions
│   ├── StyleInspector.tsx        # Background color, border, radius, shadow
│   └── CmsInspector.tsx          # Dynamic CMS field expressions & chips
├── sidebar/
│   ├── ElementLibrary.tsx        # Add Elements palette & Ready-made templates
│   └── LayersTree.tsx            # Recursive hierarchy tree (drag, lock, hide)
├── topbar/
│   └── BuilderTopBar.tsx         # Breakpoints, undo/redo, autosave, modals
├── modals/
│   ├── PageSettingsModal.tsx     # Full SEO & custom script modal
│   ├── PageHistoryModal.tsx      # Time-travel revision restore modal
│   ├── CollectionsManagerModal.tsx # CMS dataset management modal
│   └── ShortcutsModal.tsx        # Keyboard shortcut cheat sheet
├── hooks/
│   ├── useBuilderHistory.ts      # 50-step immutable undo/redo history
│   ├── useAutosave.ts            # Debounced autosave with slug conflict handling
│   └── useSnapping.ts            # Magnetic 8px snapping engine with cyan guides
└── renderer/
    └── PageRenderer.tsx          # Shared runtime rendering component tree
```

---

## 5. Detailed Working Mechanics

### 5.1. Drag & Drop and Drop-Nesting Rules
- **Container Elements**: `section`, `container`, `columns`, `grid`. These elements maintain a `children: ComponentNode[]` array and accept drops. Dropping inside them appends or inserts the node into the container.
- **Leaf Elements**: `heading`, `text`, `button`, `image`, `video`, `divider`, `spacer`. These elements cannot contain children. If a user drops an element onto a leaf element, the engine detects that `acceptsChildren === false`, finds the leaf element's parent container, and inserts the new element as an adjacent sibling directly below it.
- **Drop Indicator**: An animated magnetic drop guide appears during drag operations indicating precisely where the element will land before releasing the pointer.

### 5.2. Positioning Modes: In-Flow (Stacked) vs. Freeform (Canvas)
The builder supports two distinct layout paradigms, configurable per element in the **Layout** tab:
1. **In-Flow (Stacked)**: Standard CSS document flow (`position: relative`). Elements flow within flexbox or grid rules, adapting dynamically when sibling elements resize or when viewed on different screen sizes.
2. **Freeform (Canvas)**: Absolute positioning (`position: absolute; left: Xpx; top: Ypx`). Users can drag the element freely anywhere within its parent container using the move handle.

### 5.3. Magnetic Snapping Engine (`useSnapping.ts`)
When dragging an element in Freeform mode:
- The engine calculates coordinates against all sibling bounding boxes and canvas centerlines.
- If an edge (left, right, top, bottom, or horizontal/vertical center) approaches within **8 pixels** of an alignment target, the coordinate snaps magnetically.
- Dynamic cyan alignment guide lines (`snap.guides`) render on the canvas to provide visual feedback.

### 5.4. Responsive Breakpoint Cascades
The builder supports three standard breakpoints:
- **Desktop (1280px)**: The base design canvas. All styles defined here serve as defaults.
- **Tablet (768px)**: Overrides specific properties for medium screens.
- **Mobile (375px)**: Overrides specific properties for mobile screens.

**Cascade Resolution Rule**:
```typescript
const activeStyles =
  currentBreakpoint === 'mobile' && selectedNode.styles?.mobile
    ? { ...selectedNode.styles.desktop, ...selectedNode.styles.tablet, ...selectedNode.styles.mobile }
    : currentBreakpoint === 'tablet' && selectedNode.styles?.tablet
    ? { ...selectedNode.styles.desktop, ...selectedNode.styles.tablet }
    : selectedNode.styles?.desktop || {};
```
- Overridden properties display an **amber indicator dot** in the Properties Panel.
- Clicking the **Reset to Inherited (↺)** button clears the override for that specific property, restoring inheritance from Desktop.

### 5.5. History & State Engine (`useBuilderHistory.ts`)
- Uses immutable tree transformations (`structuredClone`).
- Maintains a past stack (up to 50 states) and a future stack.
- Supports global shortcuts: <kbd>Ctrl+Z</kbd> (Undo), <kbd>Ctrl+Y</kbd> or <kbd>Ctrl+Shift+Z</kbd> (Redo).
- Also supports <kbd>Ctrl+C</kbd> (Copy), <kbd>Ctrl+V</kbd> (Paste), <kbd>Ctrl+D</kbd> (Duplicate), <kbd>Delete</kbd> (Remove), and <kbd>Arrow Keys</kbd> (1px or 10px precision nudging).

### 5.6. Autosave & Persistence Engine (`useAutosave.ts`)
- **Debounced Save**: Changes trigger a 1.5-second debounce timer before sending a background request to the FastAPI backend.
- **Status States**:
  - `● Unsaved`: Local edits pending save.
  - `Saving...`: Async network request in flight.
  - `Saved`: Successfully persisted to PostgreSQL.
  - `Save Failed`: Network error (guarded with toast notification and retry).
- **Slug Conflict Handling**: If a slug collision occurs in the database, the backend auto-resolves it with a 4-character UUID suffix (e.g., `visual-page-7a2b`), preventing database 500 exceptions and data loss.

---

## 6. Dynamic CMS Collection Bindings

Elements can be bound to dynamic data collections rather than hardcoded text:
1. In the **CMS** tab of the Properties Panel, users enter a field path expression (e.g., `post.title`, `post.excerpt`, `product.price`).
2. Quick suggestion chips provide one-click binding for common collection attributes.
3. At render time (both in live preview and on the public route), `PageRenderer` traverses the tree:
   ```typescript
   if (node.bindings && collectionItem) {
     for (const [propKey, fieldPath] of Object.entries(node.bindings)) {
       const resolvedValue = get(collectionItem, fieldPath);
       if (resolvedValue !== undefined) {
         renderedProps[propKey] = resolvedValue;
       }
     }
   }
   ```

---

## 7. Public Page Rendering (`PublicPageView.tsx`)

When an end-user navigates to `/pages/:slug`:
1. `PublicPageView.tsx` queries `GET /api/v1/pages/slug/{slug}`.
2. If `is_published === true`, the backend returns the JSON component tree.
3. The page renders clean semantic HTML via `PageRenderer.tsx` without any editor handles, outlines, or builder UI chrome.
4. OpenGraph and SEO tags defined in `pageMeta` are injected into the HTML head via `react-helmet-async`.

---

## 8. Summary of Keyboard Shortcuts

| Shortcut | Action | Scope |
| :--- | :--- | :--- |
| <kbd>Ctrl + Z</kbd> | Undo last change | Global Builder |
| <kbd>Ctrl + Y</kbd> / <kbd>Ctrl + Shift + Z</kbd> | Redo undone change | Global Builder |
| <kbd>Ctrl + D</kbd> | Duplicate selected element | Canvas Element |
| <kbd>Ctrl + C</kbd> | Copy selected element to clipboard | Canvas Element |
| <kbd>Ctrl + V</kbd> | Paste element from clipboard into parent | Canvas Element |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Delete selected element | Canvas Element |
| <kbd>Arrow Keys</kbd> | Precision nudge by 1px | Freeform Element |
| <kbd>Shift + Arrow Keys</kbd> | Precision nudge by 10px | Freeform Element |
| <kbd>Enter</kbd> / <kbd>Space</kbd> | Select focused element | Canvas (Keyboard Nav) |
| <kbd>Escape</kbd> | Deselect element / Close modals | Canvas / Modal |
