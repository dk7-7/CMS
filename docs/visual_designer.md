# Aether CMS — Visual Designer Complete Documentation

This comprehensive manual provides complete technical, architectural, and operational documentation for the **Visual Page Designer** in Aether CMS. It details how the visual canvas is constructed, how the component tree is modeled and stored, the responsive design engine, styling rules, snapping systems, and the publish-time CSS compilation pipeline.

---

## Table of Contents
1. [Overview & Philosophy](#1-overview--philosophy)
2. [End-to-End System Architecture](#2-end-to-end-system-architecture)
3. [Component Hierarchy & Data Model (`PageJSONTree`)](#3-component-hierarchy--data-model-pagejsontree)
4. [Desktop-Ratio Frame Engine & Zoom Isolation](#4-desktop-ratio-frame-engine--zoom-isolation)
5. [Snapping Engine & Direct Canvas Manipulation](#5-snapping-engine--direct-canvas-manipulation)
6. [Element Registry & Component Catalog](#6-element-registry--component-catalog)
7. [The Properties Inspector](#7-the-properties-inspector)
8. [Dynamic CMS Collections & Field Binding](#8-dynamic-cms-collections--field-binding)
9. [State Management, History & Autosave Engine](#9-state-management-history--autosave-engine)
10. [Publish-Time Static CSS Compilation Pipeline](#10-publish-time-static-css-compilation-pipeline)
11. [Public Rendering Runtime (`/pages/:slug`)](#11-public-rendering-runtime-pagesslug)
12. [Developer Guide: Extending the Visual Builder](#12-developer-guide-extending-the-visual-builder)

---

## 1. Overview & Philosophy

The **Visual Designer** is a browser-native, layout-first page composition system built into Aether CMS. Located at the administration route `/admin/builder` and `/admin/builder/:pageId`, it allows designers and editors to compose modern web experiences with desktop-ratio screen frames, freeform direct manipulation, 8-point snapping, responsive breakpoint cascades, and dynamic database bindings.

### Core Tenets
- **Real Screen Ratios Over Generic Boxes**: Canvas frames mimic real target displays (e.g. 1440×900 16:10 PC desktops, 1920×1080 16:9 1080p, 768×1024 tablets, and 390×844 mobile phones) rather than arbitrary browser window viewports.
- **Strict Separation of Design Size vs. Zoom**: The design canvas is evaluated at its true pixel dimensions (`1440px` wide) while visual scale is handled strictly via GPU-accelerated CSS `transform: scale(z)` and `transform-origin: top center`.
- **Viewport Height Isolation (`--frame-h`)**: CSS `100vh` inside the builder evaluates against the device frame height (`var(--frame-h, 100vh)`), not the user's outer browser window, preventing layout distortion during editing.
- **Unified Single-User Governance**: All authenticated users have full authoring and publication authority. Any logged-in user can draft, revise, preview, and publish pages live without multi-role bottlenecks.
- **Zero Runtime Drift**: The client-side visual canvas inline-style resolver and the publish-time static CSS compiler share identical style-normalization rules to guarantee that what is seen in the editor matches the published public page pixel-for-pixel.

---

## 2. End-to-End System Architecture

The following diagram details the flow of data through authoring, persistence, publishing, and public delivery:

```mermaid
flowchart TD
    subgraph UI ["Authoring Environment (/admin/builder)"]
        TopBar["BuilderTopBar\n(Resolution Pill, Presets, Undo/Redo, Publish)"]
        Sidebar["ElementLibrary\n(Basics, Layout, Content, Nav)"]
        Canvas["BuilderCanvas\n(Device Frame, SnapGuides, Handles)"]
        Inspector["PropertiesPanel\n(Content, Type, Layout, Style, CMS)"]
        
        Sidebar -->|Drag & Drop| Canvas
        Canvas -->|Node Selection| Inspector
        Inspector -->|Update Props/Styles| TreeState["useBuilderHistory Hook\n(PageJSONTree State)"]
        TopBar -->|Preset Change| Canvas
        TreeState -->|Debounced 2.5s| AutoSave["useAutosave Hook"]
    end

    subgraph Backend ["FastAPI API Layer (/api/pages)"]
        AutoSave -->|PUT /api/pages/:id (Draft)| PageAPI["PageService Router"]
        TopBar -->|POST /api/pages/:id/publish| PageAPI
        PageAPI --> Compiler["CSS Compiler (css_compiler.py)\nValidates & Generates Static CSS"]
    end

    subgraph Database ["Supabase PostgreSQL Persistence"]
        PageAPI -->|Store Tree & Meta| PagesTable[("pages Table\n(id, slug, json_tree, compiled_css, css_hash)")]
        PageAPI -->|Seed Immutable Snapshot| RevisionsTable[("page_revisions Table\n(revision_number, is_pinned)")]
    end

    subgraph Delivery ["Public Site Runtime (/pages/:slug)"]
        Visitor["Public Visitor"] -->|GET /pages/:slug| PublicView["PublicPageView.tsx"]
        PublicView -->|Fetch JSON & CSS| PageAPI
        PublicView -->|Inject Static Stylesheet| StyleTag["<style data-aether-css>: Compiled CSS"]
        PublicView -->|Interpolate Collection Data| PageRenderer["PageRenderer.tsx"]
        PageRenderer --> DOM["Clean Semantic DOM Output"]
    end
```

---

## 3. Component Hierarchy & Data Model (`PageJSONTree`)

The entire layout, content, typography, responsive styling, and dynamic CMS bindings of a visual page are serialized into a single, immutable JSON tree: `PageJSONTree`.

### Schema Definition (`frontend/src/types/builder.ts`)

```typescript
export interface PageJSONTree {
  version: string;             // Schema version (e.g. "1.0.0")
  settings?: PageSettings;     // Device frame dimensions, zoom presets
  meta?: PageMeta;             // SEO metadata (title, slug, og_image, description)
  root: ComponentNode;         // Root container node (typically a layout section)
}

export interface PageSettings {
  frame?: {
    presetId?: string;         // 'desktop-1440', 'desktop-1080', 'tablet-768', etc.
    width: number;             // Width in pixels (e.g., 1440)
    height: number;            // Height in pixels (e.g., 900)
    aspectRatio?: string;      // e.g. "16:10", "16:9", "3:4"
  };
  zoomMode?: 'fit' | 'manual';
}

export interface ComponentNode {
  id: string;                  // Unique identifier (e.g. "sec-8f2a1b", "h-91c0e3")
  type: ElementType;           // 'section' | 'container' | 'heading' | 'text' | 'button' | 'image' | ...
  name: string;                // User-friendly layer label (e.g. "Hero Heading")
  category: 'basics' | 'layout' | 'content' | 'forms' | 'nav';
  props: Record<string, any>;  // Content values (text, src, href, level, alt)
  styles: ResponsiveStyles;    // Cascading per-breakpoint inline CSS
  bindings?: Record<string, string>; // Dynamic CMS field mappings (e.g. { "text": "posts.title" })
  children?: ComponentNode[];  // Child elements (for containers, sections, columns)
  isLocked?: boolean;          // Prevents dragging and resizing
  isHidden?: boolean;          // Hides from canvas and public rendering
}

export interface ResponsiveStyles {
  desktop: Record<string, any>; // Base design styles applied at desktop width
  tablet?: Record<string, any>;  // Overrides cascading at tablet width (<= 1024px)
  mobile?: Record<string, any>;  // Overrides cascading at mobile width (<= 640px)
}
```

### Style Cascade Resolution
The builder evaluates styles using a mobile-first or desktop-down cascading resolution function (`getComputedStyles`):
```typescript
const computedStyles = {
  ...node.styles.desktop,
  ...(currentBreakpoint === 'tablet' ? node.styles.tablet : {}),
  ...(currentBreakpoint === 'mobile' ? { ...node.styles.tablet, ...node.styles.mobile } : {}),
};
```
Any `height: 100vh` or `minHeight: 100vh` in the node is rewritten on the fly to `var(--frame-h, 100vh)` so that full-height hero sections fit the mock frame precisely.

---

## 4. Desktop-Ratio Frame Engine & Zoom Isolation

A critical problem in web page builders is that dragging and zooming can distort physical screen proportions. Aether CMS solves this through a dedicated frame sizing engine:

### 1. Device Resolution Presets
The top bar features an integrated frame selector dropdown supporting 5 standard device presets:

| Preset Name | Resolution | Aspect Ratio | Breakpoint Category | Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop (Default)** | 1440 × 900 px | 16:10 | `desktop` | Modern PC laptops & MacBooks |
| **Desktop 1080p** | 1920 × 1080 px | 16:9 | `desktop` | Full HD external monitors |
| **Laptop** | 1280 × 800 px | 16:10 | `desktop` | Compact notebook screens |
| **Tablet** | 768 × 1024 px | 3:4 | `tablet` | iPad / Android tablet portrait |
| **Mobile** | 390 × 844 px | 9:19.5 | `mobile` | Modern iPhone / Android flagship |
| **Custom Size** | Any $W \times H$ | Calculated | Auto-categorized | Custom viewport simulation |

Selecting any preset immediately adjusts:
1. Canvas frame dimensions (`--frame-w` and `--frame-h`).
2. Active responsive breakpoint (`desktop`, `tablet`, or `mobile`).
3. Viewport height variable `--frame-h`.
4. Saves the selected frame into `page.settings.frame` so it is restored on subsequent visits.

### 2. Zoom & Transform Isolation
- **Visual Scaling**: Zoom is implemented using CSS `transform: scale(${zoom / 100})` with `transform-origin: top center`. The physical dimensions of the frame never shrink or stretch.
- **Scroll Container Wrapping**: To eliminate spurious scrollbars caused by CSS transforms, the scaled frame is wrapped inside a bounding container sized to:
  $$\text{Container Width} = \text{Frame Width} \times \frac{\text{Zoom}}{100}$$
  $$\text{Container Height} = \text{Frame Height} \times \frac{\text{Zoom}}{100}$$
- **Auto-Fit Algorithm**: On initial load or when clicking the "Fit" button, the zoom level $z$ is computed dynamically:
  $$z = \min\left(\frac{\text{Canvas Width} - 64}{\text{Frame Width}}, \frac{\text{Canvas Height} - 64}{\text{Frame Height}}, 1.0\right)$$
- **Zoom Controls**: Includes standard zoom in/out, keyboard shortcuts, mouse-wheel zooming with `Ctrl`, a 100% reset shortcut, and a live percentage readout.

---

## 5. Snapping Engine & Direct Canvas Manipulation

The builder canvas supports precision positioning through magnetic alignment snapping and interactive 8-point resize handles:

### 1. Edge-to-Edge Magnetic Snapping (`useSnapping.ts`)
When dragging or moving elements, `useSnapping` compares the moving element's bounding box against all other elements and the canvas center:
- **Snap Axes**: Left, Center X, Right, Top, Center Y, Bottom.
- **Magnetic Distance**: 8 pixels. If an edge is within 8px of an alignment target, it snaps into place.
- **Alignment Guides**: Cyan visual guidelines (`#00e5ff`) render automatically across the canvas showing exact alignment axes.

### 2. 8-Point Bounding Box Handles
Selected elements render an interactive selection bounding box equipped with 8 directional resize handles:
- Corners: `nw`, `ne`, `sw`, `se`
- Edges: `n`, `s`, `e`, `w`
- During pointer drag, updates are calculated via `requestAnimationFrame` and committed to the React tree state on `pointerup`.

### 3. Non-Overlapping Inversely Scaled Label Chips
Elements display contextual label chips (e.g. `Hero Section`, `Heading`, `Action Button`):
- **Positioning**: Rendered 4px outside the top-left boundary of the element (`bottom: calc(100% + 4px); left: 0`). If the element sits directly at the frame ceiling, it automatically shifts inside (`top: 4px; left: 4px`) to avoid truncation.
- **Inverse Zoom Scaling**: Chips use `transform: scale(${1 / (zoom / 100)})` with `transform-origin: bottom left` so they stay legible at 20px rendered height regardless of whether the canvas is zoomed to 40%, 59%, or 100%.
- **Hover/Selection Guard**: Chips are only displayed on the hovered or selected element, keeping the canvas uncluttered.

---

## 6. Element Registry & Component Catalog

All elements available in the designer are registered in `frontend/src/components/builder/elements/registry.ts`.

### Built-in Element Types

| Category | Element Type | Description | Key Props & Capabilities |
| :--- | :--- | :--- | :--- |
| **Layout** | `section` | Full-width vertical layout block | Viewport height snapping (`--frame-h`), background colors/gradients, padding. |
| **Layout** | `container` | Constrained content wrapper | Max-width constraints (e.g. 1200px), auto horizontal centering. |
| **Layout** | `columns` | Multi-column flex/grid container | 2-column, 3-column, 4-column presets with responsive wrap. |
| **Layout** | `card` | Elevated card container | Border radius, shadows, border styles, internal padding. |
| **Basics** | `heading` | Structured typography title | H1 to H6 tag levels, fluid font size via `clamp(32px, 5vw, 64px)`. |
| **Basics** | `paragraph` | Body text block | Font stack, line-height, text color, link formatting. |
| **Basics** | `button` | Call-to-action button | `href`, target, variant (primary, outline, ghost), icon slots. |
| **Basics** | `divider` | Horizontal separator | Thickness, line style (solid, dashed), color, margins. |
| **Basics** | `spacer` | Variable blank vertical space | Adjustable height in pixels or rems. |
| **Media** | `image` | Responsive media element | `src`, `alt`, aspect ratio lock, object-fit (cover, contain). |
| **Media** | `video` | Video player | YouTube / Vimeo embed or direct MP4 stream with autoplay/controls. |
| **Nav** | `navbar` | Navigation header | Logo slot, menu items, responsive mobile hamburger toggle. |

---

## 7. The Properties Inspector

When an element on the canvas is selected, the right-hand **PropertiesPanel** (`PropertiesPanel.tsx`) opens, displaying contextual inspectors organized into dedicated tabs:

### Inspector Tabs
1. **Content Tab**: Edits raw values (heading text, button label, image URL, link targets).
2. **Type / Typography Tab**:
   - Modern font stacks: Inter, Playfair Display, JetBrains Mono, System Sans.
   - Fluid typography controls using `clamp()` (min size, preferred viewport scaling, max size).
   - Letter spacing, line height, text transform (uppercase, capitalize).
3. **Layout Tab**:
   - Display modes: `flex`, `grid`, `block`.
   - Flex direction, justify content, align items, and gap controls.
   - 8-point margin and padding inputs.
4. **Style Tab**:
   - Background colors with hex/alpha picker.
   - Border radius (0px, 4px, 8px, 16px, 9999px pill).
   - Box shadow presets (subtle, elevated, floating, inset).
   - Opacity slider.
5. **CMS Tab**:
   - Binds component properties directly to Supabase collection columns (see Section 8).

---

## 8. Dynamic CMS Collections & Field Binding

Aether CMS features a dynamic collection engine that lets Visual Pages render live data:

### How Field Binding Works
1. **Collections Engine**: Users define custom database tables (e.g. `team_members`, `products`, `case_studies`) via the Collections Manager modal.
2. **Binding Syntax**: Any component prop can be bound to a collection field using the syntax `{{collection_name.field_name}}` (e.g. `{{products.price}}` or `{{team_members.avatar_url}}`).
3. **Collection Repeater**: Placing a container in `repeater` mode automatically loops through rows of a selected collection, cloning the child nodes and injecting row data into each clone.

---

## 9. State Management, History & Autosave Engine

### 1. Undo/Redo History Stack (`useBuilderHistory.ts`)
- Maintains a 50-step circular state stack of `PageJSONTree` snapshots.
- Changes made via the canvas or properties panel push a new snapshot to the history stack.
- Supports standard shortcuts:
  - `Ctrl + Z`: Undo
  - `Ctrl + Y` or `Ctrl + Shift + Z`: Redo
  - `Ctrl + D`: Duplicate selected node
  - `Ctrl + C` / `Ctrl + V`: Copy and paste node clipboard
  - Arrow keys: Nudge 1px (Shift + Arrow: 10px)
  - `Delete` / `Backspace`: Remove selected node

### 2. Background Autosave Pipeline (`useAutosave.ts`)
- Automatically tracks tree mutations and debounces saves by **2.5 seconds** (`debounceMs: 2500`).
- Displays a live status badge in the top bar:
  - `saved`: Green checkmark with last saved timestamp.
  - `saving`: Blue animated spinner.
  - `unsaved`: Amber pill indicating pending changes.
  - `error`: Red alert banner with automatic fallback retry.
- Manual save draft and publish actions trigger an immediate synchronous flush (`triggerSaveNow()`).

---

## 10. Publish-Time Static CSS Compilation Pipeline

To deliver near-instant load times on public routes, Aether CMS compiles the visual JSON tree into a single minified, static CSS stylesheet at publish time:

### Static CSS Compiler (`backend/app/services/css_compiler.py`)
When `POST /api/pages/:id/publish` is triggered:
1. **Tree Traversal**: The compiler recursively walks every node in the `json_tree`.
2. **Class Generation**: Unique, deterministic class names are assigned based on node IDs (e.g. `.ae-node-sec-8f2a1b`).
3. **Media Query Compilation**:
   - Base desktop styles are emitted into the root class rule.
   - Tablet overrides are wrapped in `@media (max-width: 1024px) { ... }`.
   - Mobile overrides are wrapped in `@media (max-width: 640px) { ... }`.
4. **Security Sanitization**:
   - Rejects illegal expressions, `javascript:`, external `@import`, and unwhitelisted `url()` paths.
   - Enforces property and value validation.
5. **Atomic Persistence & ETag Generation**:
   - An MD5/SHA-256 hash of the compiled stylesheet (`css_hash`) is generated.
   - Both `compiled_css` and `css_hash` are saved atomically into the `pages` database row and pinned into `page_revisions`.
   - The public API serves the page with an `ETag: W/"<css_hash>"` header enabling full browser and CDN edge caching.

---

## 11. Public Rendering Runtime (`/pages/:slug`)

When visitors navigate to a published visual page:
1. **Route Matching**: `PublicPageView.tsx` intercepts requests to `/pages/:slug`.
2. **Public API Retrieval**: Calls `GET /api/pages/slug/:slug` (no authentication required).
3. **Static Stylesheet Injection**: The pre-compiled `compiled_css` string is injected directly into the document `<head>` inside a `<style data-aether-page-css>` tag, preventing Flash of Unstyled Content (FOUC).
4. **Semantic DOM Generation**: `PageRenderer.tsx` iterates through the JSON component tree and renders semantic HTML nodes (`<section>`, `<main>`, `<header>`, `<h1>`, `<p>`, `<a>`) without bulky iframe or builder wrapper overhead.
5. **SEO & Social Graph**: `react-helmet-async` populates the page `<title>`, `<meta name="description">`, canonical links, OpenGraph tags, and Twitter Cards from `tree.meta`.

---

## 12. Developer Guide: Extending the Visual Builder

### Registering a New Element Type in 3 Steps

#### Step 1: Define the Type in `frontend/src/types/builder.ts`
```typescript
export type ElementType =
  | 'section'
  | 'heading'
  // Add your new element type:
  | 'testimonial_card';
```

#### Step 2: Register Properties & Defaults in `frontend/src/components/builder/elements/registry.ts`
```typescript
export const ELEMENT_REGISTRY: Record<ElementType, ElementDefinition> = {
  // ... existing elements
  testimonial_card: {
    type: 'testimonial_card',
    name: 'Testimonial Card',
    category: 'content',
    icon: 'Quote',
    defaultProps: {
      quote: 'This visual designer accelerated our delivery tenfold.',
      author: 'Jane Doe',
      role: 'VP of Product',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    },
    defaultStyles: {
      desktop: {
        padding: '24px',
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(10, 61, 115, 0.08)',
      },
    },
  },
};
```

#### Step 3: Implement Visual Rendering in `frontend/src/components/builder/renderer/ElementRenderer.tsx`
```tsx
case 'testimonial_card':
  return (
    <div id={node.id} style={computedStyles} className="ae-testimonial-card">
      <p className="italic text-slate-700">"{node.props.quote}"</p>
      <div className="flex items-center gap-3 mt-4">
        {node.props.avatarUrl && (
          <img src={node.props.avatarUrl} alt={node.props.author} className="w-10 h-10 rounded-full object-cover" />
        )}
        <div>
          <h4 className="font-semibold text-sm text-[#0a3d73]">{node.props.author}</h4>
          <span className="text-xs text-slate-500">{node.props.role}</span>
        </div>
      </div>
    </div>
  );
```
That's all! The new element immediately appears in the Element Library sidebar, supports dragging, snapping, responsive breakpoint styling, and compiles into static CSS automatically upon publishing.
