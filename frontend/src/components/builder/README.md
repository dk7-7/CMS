# Aether CMS — Visual Drag & Drop Page Builder

A responsive, visual drag-and-drop page builder embedded directly inside the Aether CMS administration workspace (`/admin/builder`). It gives designers and editors complete creative freedom with live snapping, responsive breakpoints, layer reordering, and CMS collections.

---

## 1. Architectural Overview

```
                      +---------------------------------------+
                      |       DndContext (PointerSensor)      |
                      +---------------------------------------+
                                          |
        +---------------------------------+---------------------------------+
        |                                 |                                 |
+-------------------+            +-------------------+            +-------------------+
|  ElementLibrary   |            |   BuilderCanvas   |            |  PropertiesPanel  |
| (Palette & Layers)|            | (Snapping/Handles)|            | (Props, CSS, CMS) |
+-------------------+            +-------------------+            +-------------------+
        |                                 |                                 |
        +---------------------------------+---------------------------------+
                                          |
                      +---------------------------------------+
                      |       PageRenderer / Public Site      |
                      |      Shared Component Tree Runtime    |
                      +---------------------------------------+
```

### Core Technologies
- **Drag & Drop:** `@dnd-kit/core` with pointer sensors for palette drag-in, and native Pointer Events for canvas freeform manipulation and 8-point resizing (100% React 19 compatible).
- **Responsive System:** Cascading breakpoints (`desktop`: 1280px, `tablet`: 768px, `mobile`: 375px). Overrides set on tablet or mobile cascade cleanly from desktop defaults.
- **Snapping Engine:** `useSnapping.ts` calculates edge-to-edge alignment (top, bottom, center, left, right) against surrounding sibling nodes and canvas centerlines with an 8px magnetic threshold and dynamic cyan guides.
- **History & Rollback:** 50-step undo/redo stack (`Ctrl+Z`, `Ctrl+Y`) plus server-backed revision snapshots upon publication.
- **CMS Collections:** Dynamic field binding (`{{collection.field}}`) resolving at render time from structured datasets.

---

## 2. Component Tree Schema (`PageJSONTree`)

Pages are stored as recursive JSON component trees with isolated props and per-breakpoint styling overrides:

```json
{
  "version": "1.0.0",
  "root": {
    "id": "root-section",
    "type": "section",
    "name": "Hero Section",
    "category": "layout",
    "props": {
      "backgroundColor": "#f4f9ff"
    },
    "styles": {
      "desktop": {
        "padding": "60px 24px",
        "display": "flex",
        "flexDirection": "column",
        "alignItems": "center"
      },
      "mobile": {
        "padding": "32px 16px"
      }
    },
    "children": [
      {
        "id": "heading-1",
        "type": "heading",
        "name": "Hero Title",
        "category": "basics",
        "props": {
          "text": "Scale Your Velocity",
          "level": 1
        },
        "styles": {
          "desktop": {
            "fontSize": "2.75rem",
            "color": "#0a3d73"
          },
          "mobile": {
            "fontSize": "1.875rem"
          }
        }
      }
    ]
  },
  "meta": {
    "title": "Agency Landing",
    "slug": "agency-landing",
    "description": "High converting agency page"
  }
}
```

---

## 3. How to Add a New Element Type

Adding a new element (e.g., `pricing_card`, `countdown_timer`, or `video_hero`) requires only 2 straightforward steps:

### Step 1: Register in `frontend/src/components/builder/elements/registry.ts`

Add an entry into `ELEMENT_REGISTRY`:

```typescript
countdown: {
  type: 'countdown',
  name: 'Countdown Timer',
  category: 'content',
  icon: 'Clock',
  description: 'Event launch countdown timer',
  defaultProps: {
    targetDate: '2026-12-31T23:59:59Z',
    labels: 'Days, Hours, Minutes, Seconds',
  },
  defaultStyles: {
    desktop: {
      padding: '16px',
      display: 'flex',
      gap: '12px',
      color: '#0a3d73',
    },
  },
  allowedParents: ['section', 'container', 'columns', 'grid'],
}
```

### Step 2: Implement Render Logic in `frontend/src/components/builder/renderer/ElementRenderer.tsx`

Add the case inside the `switch (node.type)` statement:

```tsx
case 'countdown':
  return (
    <div style={mergedStyles} className={baseClassName}>
      <div className="font-mono text-lg font-bold">
        {node.props?.targetDate || '00 : 00 : 00 : 00'}
      </div>
    </div>
  );
```

The element will immediately appear in the **Element Library** sidebar under its category, become draggable onto the canvas, support selection, 8-point resizing, snapping, and expose its props in the **Properties Panel**!

---

## 4. Keyboard Shortcuts Reference

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Z` / `Cmd + Z` | Undo last canvas operation |
| `Ctrl + Y` / `Cmd + Shift + Z` | Redo undone operation |
| `Delete` / `Backspace` | Delete selected component (root protected) |
| `Ctrl + D` / `Cmd + D` | Duplicate selected element |
| `Escape` | Deselect active component |

---

## 5. Security & Public Rendering
- Public visual pages are served dynamically via `/pages/:slug`.
- All text props and custom code are sanitized to prevent XSS.
- Iframes rendering arbitrary user HTML run strictly in sandboxed mode (`sandbox="allow-scripts"`).
- CMS collections and pages are protected by 24-hour expiration JWT tokens with RBAC enforcement.
