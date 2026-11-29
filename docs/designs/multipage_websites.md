# Architecture Blueprint: Multipage Websites for Aether CMS Visual Designer

* **Document ID:** `EGM-ARCH-2026-004`
* **Status:** Ratified Architectural Specification (`Approved for Implementation`)
* **Author:** dilipkumarsp07
* **Date:** 2026-11-24
* **System Component:** Visual Designer, Page Compiler, Routing Engine, Database Schema
* **Target Version:** Aether CMS v2.4.0

---

## 1. Problem Statement & Core Tenets

### 1.1 Problem Statement
The current Aether Visual Page Builder operates strictly on an isolated single-page paradigm. Each page exists as an autonomous row in `pages` with its own isolated component tree (`json_tree`) and monolithic compiled stylesheet (`compiled_css`). Public pages are served exclusively via flat slug lookups at `/pages/:slug`.

This architecture imposes four hard limitations:
1. **Redundant Layout Duplication**: Shared layout chrome (global headers, footers, announcement bars) must be manually duplicated into every page's tree. Updating the main navigation requires manually editing every page individually.
2. **Global Styling Fragmentation**: Design tokens (brand color scales, typography scales, border radii) are embedded into component node inline styles rather than inherited from a centralized site theme.
3. **Flat Route Namespace**: Routes cannot be nested in a path hierarchy (e.g., `/services/web-design` cannot be grouped under `/services`).
4. **Publishing Contention and Half-Baked Leaks**: Publishing updates across a collection of pages requires individual page publishes. There is no atomic multi-page deployment, no release rollback, and draft pages can be accidentally published without review.

### 1.2 Core Tenets
* **Strict Backward Compatibility**: Existing standalone pages (`site_id IS NULL`) served at `/pages/:slug` must continue functioning with zero schema or runtime regression.
* **Separation of Design Time and Release Time**: Editors work in drafts; public traffic sees only immutable, validated release snapshots. Publishing a site is an atomic $O(1)$ release pointer flip.
* **Three-Layer Scoped Styling**: CSS must be strictly stratified into Site Theme Tokens, Shared Block Rules, and Page-Local Rules with `.ae-{scope}-{id}` class prefixes to prevent style bleeding.
* **Zero Flash of Unstyled Content (Zero-FOUC)**: Navigation between pages within a site must operate as a smooth single-page application (SPA) with prefetching and React 19 style precedence guarantees.
* **Non-Destructive URL Evolution**: Renaming or moving a page automatically establishes a managed redirect pipeline (24-hour temporary 302 with undo capability, graduating to permanent 301).

---

## 2. Goals & Non-Goals

### 2.1 Goals
1. **Schema Extension**: Provide an expand-then-contract PostgreSQL migration introducing `sites`, `site_blocks`, `site_releases`, and `page_redirects`, while adding hierarchical columns to `pages`.
2. **Three-Layer Scoped CSS Compiler**: Implement a compiler pipeline generating:
   - Layer 1: Site Theme Tokens (`.ae-theme-tokens`).
   - Layer 2: Shared Block Styles (`.ae-block-{block_id}`).
   - Layer 3: Page-Local Styles (`.ae-page-{page_id}`).
3. **Atomic Multi-Page Release Snapshot**: Allow editors to stage pages via `ready_revision_id`, validate the whole site via pre-flight checks, and atomically publish via `sites.active_release_id`.
4. **Visual Builder Multipage Interface**: Provide a left-sidebar "Pages" hierarchy tree, a top-bar site selector/switcher, global block bounding frames (`[🌐 Global Header]`), and parameterized block variant overrides (`default`, `transparent_overlay`, `minimal`, `hidden`).
5. **Zero-FOUC Public Runtime**: Deliver client-side routing at `/s/:siteSlug/*` with link prefetching, React 19 style precedence, and reference-counted CSS mounting.
6. **Machine-Readable Metadata**: Automatically generate dynamic `sitemap.xml` and `llms.txt` endpoints for any published site.

### 2.2 Non-Goals
1. **Multi-Tenant Organization Isolation**: Sites belong to the primary CMS installation; multi-tenant database isolation or cross-organization billing boundaries are outside this scope.
2. **Real-Time Multiplayer Collaboration**: Concurrent Operational Transformation (OT) or CRDT-based simultaneous canvas editing (Figma-style) is deferred to a future initiative.
3. **Automatic SSL/TLS Domain Provisioning**: The routing layer resolves incoming requests via HTTP `Host` headers matching `sites.settings->>'custom_domain'`, but Let's Encrypt automated certificate issuance is handled by external reverse proxies (e.g., Caddy, Traefik, Cloudflare).

---

## 3. High-Level Architecture & Flow

```mermaid
flowchart TD
    subgraph Editor ["Visual Designer (Admin Portal)"]
        Sidebar["Pages Drawer (Tree / Reorder)"]
        Canvas["Visual Canvas (Frame + Overlay)"]
        TopBar["Site Switcher & Publish Modal"]
    end

    subgraph Backend ["Aether Backend Services"]
        PageService["Page & Site Service"]
        CSSCompiler["3-Layer CSS Compiler"]
        ReleaseEngine["Release Snapshot Engine"]
    end

    subgraph Storage ["PostgreSQL (Supabase)"]
        SitesTbl["sites (active_release_id)"]
        BlocksTbl["site_blocks (json_tree, css)"]
        PagesTbl["pages (site_id, path, ready_revision_id)"]
        ReleasesTbl["site_releases (manifest, tokens)"]
        RedirectsTbl["page_redirects (from_path, to_path)"]
    end

    subgraph PublicRuntime ["Public Delivery Runtime (/s/:siteSlug/*)"]
        Resolver["Path & Host Resolver"]
        SPARouter["React 19 Zero-FOUC Runtime"]
        PrefetchEngine["Link Prefetcher (Hover/Focus)"]
    end

    TopBar -->|Stage Ready Revisions| PageService
    TopBar -->|Trigger Site Publish| ReleaseEngine
    ReleaseEngine -->|Compile 3 Layers| CSSCompiler
    ReleaseEngine -->|Insert Snapshot & Flip Pointer| Storage
    Resolver -->|Read Active Release| Storage
    PublicRuntime -->|Prefetch JSON + Scoped CSS| Resolver
```

### 3.1 Publication Lifecycle Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Editor as Content Editor
    participant Modal as Pre-Publish Dialog
    participant API as /api/sites/{id}/publish
    participant Compiler as CSS Compiler
    participant DB as PostgreSQL Database
    participant Public as Public Visitors

    Editor->>Modal: Click "Publish Site"
    Modal->>API: GET /api/sites/{id}/prepublish-check
    API->>DB: Query pages where status='ready' and modified blocks
    API-->>Modal: Return staged pages, draft exclusions, linter warnings
    Note over Modal: Editor reviews changes, fixes warnings or uses 1-Click Decouple
    Editor->>Modal: Confirm Publish
    Modal->>API: POST /api/sites/{id}/publish (staged_page_ids)
    API->>Compiler: Compile Site Theme Tokens (Layer 1)
    API->>Compiler: Compile Modified Site Blocks (Layer 2)
    API->>Compiler: Compile Staged Pages (Layer 3)
    Compiler-->>API: Compiled CSS strings + SHA-256 hashes
    rect rgb(240, 248, 255)
        Note over API,DB: Atomic Transaction Begin
        API->>DB: INSERT INTO site_releases (manifest, theme_css, block_hashes)
        API->>DB: UPDATE pages SET status='published' WHERE id IN (staged_page_ids)
        API->>DB: UPDATE sites SET active_release_id = new_release_id
        Note over API,DB: Atomic Transaction Commit (<20ms)
    end
    API-->>Modal: 200 OK (release_id, published_at)
    Public->>API: GET /s/main-site/about
    API-->>Public: Active release snapshot (Zero-FOUC rendered DOM)
```

---

## 4. Database Schema & Migration Specification

### 4.1 Schema DDL Script (`0002_multipage_sites.sql`)

```sql
-- Step 1: Create Extensions and Enums
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Step 2: Create Sites Table
CREATE TABLE sites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    home_page_id UUID NULL, -- Deferrable circular foreign key added below
    active_release_id UUID NULL, -- Foreign key added below
    theme JSONB NOT NULL DEFAULT '{
        "colors": {
            "primary": "#0b6bcb",
            "primary_hover": "#0a3d73",
            "background": "#ffffff",
            "surface": "#f4f9ff",
            "text": "#111827",
            "text_muted": "#64748b",
            "border": "#e2e8f0"
        },
        "fonts": {
            "heading": "Inter, sans-serif",
            "body": "system-ui, -apple-system, sans-serif"
        },
        "spacing": {
            "unit": "8px",
            "container_max": "1200px"
        },
        "radii": {
            "sm": "4px",
            "md": "8px",
            "lg": "12px",
            "full": "9999px"
        }
    }'::jsonb,
    nav JSONB NOT NULL DEFAULT '[]'::jsonb,
    settings JSONB NOT NULL DEFAULT '{
        "custom_domain": null,
        "trailing_slash": false,
        "robots_policy": "index, follow",
        "favicon_url": null,
        "custom_404_page_id": null
    }'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Step 3: Create Site Blocks Table (Global Header, Footer, Announcement Bar)
CREATE TABLE site_blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    block_type VARCHAR(40) NOT NULL, -- 'header', 'footer', 'banner', 'custom'
    json_tree JSONB NOT NULL,
    compiled_css TEXT NULL,
    css_hash VARCHAR(64) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_site_block_name UNIQUE (site_id, name)
);

-- Step 4: Expand Pages Table for Hierarchical Multi-page
ALTER TABLE pages
    ADD COLUMN IF NOT EXISTS site_id UUID NULL REFERENCES sites(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS path VARCHAR(255) NULL,
    ADD COLUMN IF NOT EXISTS parent_id UUID NULL REFERENCES pages(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_home BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS show_in_nav BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS ready_revision_id UUID NULL,
    ADD COLUMN IF NOT EXISTS block_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Step 5: Add Deferrable Circular Foreign Key for Home Page
ALTER TABLE sites
    ADD CONSTRAINT fk_sites_home_page
    FOREIGN KEY (home_page_id) REFERENCES pages(id) ON DELETE SET NULL
    DEFERRABLE INITIALLY DEFERRED;

-- Step 6: Create Immutable Release Snapshots Table
CREATE TABLE site_releases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    release_number INT NOT NULL,
    manifest JSONB NOT NULL, -- Map of path -> {page_id, revision_id, title, css_hash}
    theme_css TEXT NOT NULL,
    theme_css_hash VARCHAR(64) NOT NULL,
    block_hashes JSONB NOT NULL DEFAULT '{}'::jsonb, -- Map of block_id -> css_hash
    published_by_id UUID NULL,
    change_summary TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_site_release_number UNIQUE (site_id, release_number)
);

-- Step 7: Add Foreign Key from sites to active_release_id
ALTER TABLE sites
    ADD CONSTRAINT fk_sites_active_release
    FOREIGN KEY (active_release_id) REFERENCES site_releases(id) ON DELETE SET NULL;

-- Step 8: Create Page Redirects Table
CREATE TABLE page_redirects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    from_path VARCHAR(255) NOT NULL,
    to_path VARCHAR(255) NOT NULL,
    status_code INT NOT NULL DEFAULT 302, -- 302 for grace period, promoted to 301
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    promoted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_site_from_path UNIQUE (site_id, from_path)
);

-- Step 9: Partial Unique Indexes
-- Multi-page unique path per site
CREATE UNIQUE INDEX idx_pages_site_path
    ON pages (site_id, path)
    WHERE site_id IS NOT NULL;

-- Standalone backward-compatible slug uniqueness
CREATE UNIQUE INDEX idx_pages_standalone_slug
    ON pages (slug)
    WHERE site_id IS NULL;

-- Guarantee exactly one home page per site
CREATE UNIQUE INDEX idx_pages_one_home_per_site
    ON pages (site_id)
    WHERE site_id IS NOT NULL AND is_home = TRUE;

-- Fast index for site tree navigation queries
CREATE INDEX idx_pages_tree_nav
    ON pages (site_id, parent_id, sort_order)
    WHERE site_id IS NOT NULL;
```

### 4.2 Hierarchy Acyclicity Guard (SQL Trigger)

To ensure an editor cannot accidentally create a circular dependency (e.g. Page A is parent of Page B, and Page B is made parent of Page A), a PostgreSQL trigger executes a recursive CTE before any `UPDATE` on `parent_id`:

```sql
CREATE OR REPLACE FUNCTION check_page_hierarchy_cycle()
RETURNS TRIGGER AS $$
DECLARE
    cycle_detected BOOLEAN;
BEGIN
    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.id = NEW.parent_id THEN
        RAISE EXCEPTION 'Page cannot be its own parent (id: %)', NEW.id;
    END IF;

    WITH RECURSIVE lineage AS (
        SELECT id, parent_id, 1 as depth
        FROM pages
        WHERE id = NEW.parent_id
        UNION ALL
        SELECT p.id, p.parent_id, l.depth + 1
        FROM pages p
        INNER JOIN lineage l ON p.id = l.parent_id
        WHERE l.depth < 50
    )
    SELECT EXISTS (
        SELECT 1 FROM lineage WHERE id = NEW.id
    ) INTO cycle_detected;

    IF cycle_detected THEN
        RAISE EXCEPTION 'Hierarchy cycle detected: assigning parent_id % to page % introduces a recursive loop', NEW.parent_id, NEW.id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_verify_page_acyclicity
    BEFORE INSERT OR UPDATE OF parent_id ON pages
    FOR EACH ROW
    EXECUTE FUNCTION check_page_hierarchy_cycle();
```

---

## 5. Three-Layer Scoped CSS Pipeline

### 5.1 Compilation Hierarchy

To guarantee zero style leakage, instant block invalidation, and maximum cache reuse, CSS is generated in three decoupled layers:

| Layer | Generator Target | Scope Prefix | ETag / Invalidation Trigger | Cache-Control Header |
| :--- | :--- | :--- | :--- | :--- |
| **Layer 1: Theme Tokens** | `sites.theme` | `:root, .ae-site-theme` | Hash of `sites.theme` JSON | `public, max-age=31536000, immutable` |
| **Layer 2: Shared Blocks** | `site_blocks.json_tree` | `.ae-block-{id}` | Hash of compiled block CSS | `public, max-age=31536000, immutable` |
| **Layer 3: Page-Local** | `pages.json_tree` (local nodes) | `.ae-page-{id}` | Hash of page local rules | `public, max-age=31536000, immutable` |

### 5.2 Layer 1: Site Theme Tokens Generator
The site theme JSON translates directly into standard CSS custom properties applied at `:root` and scoped container `.ae-site-theme`:

```css
:root, .ae-site-theme {
  --ae-color-primary: #0b6bcb;
  --ae-color-primary-hover: #0a3d73;
  --ae-color-bg: #ffffff;
  --ae-color-surface: #f4f9ff;
  --ae-color-text: #111827;
  --ae-color-text-muted: #64748b;
  --ae-color-border: #e2e8f0;
  --ae-font-heading: Inter, sans-serif;
  --ae-font-body: system-ui, -apple-system, sans-serif;
  --ae-spacing-unit: 8px;
  --ae-container-max: 1200px;
  --ae-radius-sm: 4px;
  --ae-radius-md: 8px;
  --ae-radius-lg: 12px;
}
```

### 5.3 Layer 2 & 3: Component AST Scoping Algorithm
The server-side compiler (`app.services.css_compiler`) isolates selectors using strict prefixing:
1. Every shared block wrapper node emits `<header class="ae-block ae-block-{id} {custom_classes}">`.
2. Every page content wrapper emits `<main class="ae-page ae-page-{id}">`.
3. Every component rule is scoped under `.ae-block-{id} .node-{nodeId}` or `.ae-page-{id} .node-{nodeId}`.
4. Bare element tags (e.g. `h1`, `p`, `a`) are forbidden as unqualified root rules. They must be qualified by their node ID class (`.node-xyz h1`).
5. All property values are validated against the strict `ALLOWED_CSS_PROPERTIES` allowlist. Values containing `url(javascript:)`, `@import`, `expression()`, or unescaped closing brackets are rejected by the AST tokenizer before compilation.

```python
def compile_scoped_stylesheet(
    scope_type: str, # "block" or "page"
    scope_id: str,
    component_tree: Dict[str, Any]
) -> Tuple[str, str]:
    """Compiles AST styles with strict root scoping prefix:
    .ae-{scope_type}-{scope_id} .node-{id}
    """
    prefix = f".ae-{scope_type}-{scope_id}"
    rules: List[str] = []
    
    def walk(node: Dict[str, Any]):
        node_id = node.get("id")
        styles = node.get("props", {}).get("styles", {})
        if styles and node_id:
            rule_declarations = []
            for prop, val in styles.items():
                clean_prop = _sanitize_css_prop(prop)
                clean_val = _sanitize_css_val(val)
                if clean_prop and clean_val:
                    rule_declarations.append(f"  {clean_prop}: {clean_val};")
            if rule_declarations:
                rules.append(f"{prefix} .node-{node_id} {{\n" + "\n".join(rule_declarations) + "\n}")
        for child in node.get("children", []):
            walk(child)

    walk(component_tree.get("root", {}))
    compiled_css = "\n\n".join(rules)
    css_hash = hashlib.sha256(compiled_css.encode("utf-8")).hexdigest()[:16]
    return compiled_css, css_hash
```

---

## 6. Release Snapshot & Publishing Protocol

### 6.1 State Machine Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft : Create Page
    Draft --> Draft : Autosave (json_tree)
    Draft --> Ready : Mark as Ready (pin revision)
    Ready --> Draft : Subsequent Edit (creates new revision)
    Ready --> Published : Atomic "Publish Site" Transaction
    Published --> Ready : Mark new edit as Ready
    Published --> Published : Live in Active Release
```

1. **`draft`**: Working draft stored in `pages.json_tree`. Visible only to authenticated editors in the canvas.
2. **`ready`**: Explicitly validated snapshot pinned in `pages.ready_revision_id`. New draft edits do not alter this pinned revision.
3. **`published`**: Part of the current active `site_releases.manifest`. Public traffic always resolves to this revision.

### 6.2 Pre-Publish Linter & Verification
Before committing a release, the backend runs pre-flight checks:
* **Dead Internal Link Check**: Validates all `href="/..."` links against the planned published path manifest. Links referencing draft-only pages are flagged.
* **Navigation Sanity Check**: Ensures all navigation links in `sites.nav` point to pages marked `ready` or already `published`.
* **CSS Validation**: Verifies that every staged page and shared block compiles without AST errors or security violations.
* **1-Click Decoupling**: If an editor wants to push the site immediately but has an unready page linked in the menu, the modal provides a **"Decouple & Publish Remainder"** button that temporarily sets `show_in_nav = false` and excludes that page from the release manifest.

### 6.3 Release Snapshot Execution (`publish_site`)
Publishing does not execute row-by-row updates across dozens of pages. Instead, it generates an immutable release record in a single transaction:

```python
async def publish_site(
    site_id: str,
    selected_page_ids: List[str],
    user_id: str,
    summary: Optional[str] = None
) -> Dict[str, Any]:
    # 1. Fetch site and validated ready revisions
    site = await fetch_site_with_theme(site_id)
    pages = await fetch_pages_ready_for_publish(site_id, selected_page_ids)
    blocks = await fetch_site_blocks(site_id)
    
    # 2. In-memory compilation
    theme_css, theme_hash = compile_theme_tokens(site["theme"])
    block_hashes = {}
    for block in blocks:
        css, chash = compile_scoped_stylesheet("block", block["id"], block["json_tree"])
        block_hashes[block["id"]] = {"hash": chash, "css": css}
        
    manifest = {}
    for page in pages:
        rev_id = page["ready_revision_id"] or page["current_revision_id"]
        p_css, p_hash = compile_scoped_stylesheet("page", page["id"], page["json_tree"])
        manifest[page["path"]] = {
            "page_id": page["id"],
            "revision_id": rev_id,
            "title": page["title"],
            "css_hash": p_hash,
            "page_css": p_css,
            "block_overrides": page.get("block_overrides", {})
        }
        
    # 3. Single Atomic Database Transaction (< 20ms)
    async with db.transaction():
        next_version = await get_next_release_number(site_id)
        release_id = await db.insert_site_release({
            "site_id": site_id,
            "release_number": next_version,
            "manifest": manifest,
            "theme_css": theme_css,
            "theme_css_hash": theme_hash,
            "block_hashes": {b_id: d["hash"] for b_id, d in block_hashes.items()},
            "published_by_id": user_id,
            "change_summary": summary or f"Release v{next_version}"
        })
        
        # Point site to active release
        await db.execute(
            "UPDATE sites SET active_release_id = $1, updated_at = NOW() WHERE id = $2",
            release_id, site_id
        )
        # Update page statuses to published
        await db.execute(
            "UPDATE pages SET status = 'published' WHERE id = ANY($1)",
            selected_page_ids
        )
        
    return {"release_id": release_id, "release_number": next_version}
```

---

## 7. Zero-FOUC Client-Side SPA Runtime

### 7.1 Architecture & React 19 Style Precedence
When a visitor browses `/s/:siteSlug/*`, the page behaves as a fast SPA without browser reloads:
1. **React 19 Native Hoisting**: Uses `<style precedence="...">` attributes. React 19 hoists these tags to `<head>`, deduplicates identical style blocks, and suspends rendering until the DOM stylesheet is parsed:
   - `<style precedence="site-theme">` (Theme tokens, permanent)
   - `<style precedence="site-block">` (Header/footer blocks, permanent)
   - `<style precedence="site-page">` (Page-specific rules, swapped on navigation)

### 7.2 Reference-Counted Style Swapping & Zero-FOUC
To eliminate the flash of unstyled content during client-side navigation:
1. When a user hovers or focuses on an internal link (`<AetherLink href="/about">`), the runtime immediately prefetches `/api/s/:siteSlug/pages/about` (JSON tree + CSS).
2. On click, `React.startTransition()` begins rendering the new page tree in memory.
3. The new page stylesheet (`.ae-page-{newId}`) is mounted with `precedence="site-page"`.
4. The outgoing page stylesheet is not removed synchronously. Instead, an unmount cleanup hook delays unmounting until two animation frames (`requestAnimationFrame`) have elapsed, ensuring the new DOM layout has painted completely before older styles are dropped.

```tsx
// frontend/src/runtime/AetherSiteRuntime.tsx
export function AetherPageRenderer({ site, release, path }: RuntimeProps) {
  const pageData = release.manifest[path];
  
  if (!pageData) {
    return <Custom404 site={site} />;
  }

  return (
    <div className="ae-site-root ae-site-theme">
      {/* Layer 1: Site Theme Tokens */}
      <style precedence="site-theme">{release.theme_css}</style>
      
      {/* Layer 2: Global Header (unless overridden to hidden) */}
      {pageData.block_overrides?.header !== 'hidden' && (
        <AetherBlockRenderer
          blockId={site.header_block_id}
          variant={pageData.block_overrides?.header || 'default'}
        />
      )}

      {/* Layer 3: Page-Local Styles & Nodes */}
      <style precedence="site-page">{pageData.page_css}</style>
      <main className={`ae-page ae-page-${pageData.page_id}`}>
        <ComponentTreeRenderer node={pageData.json_tree.root} />
      </main>

      {/* Layer 2: Global Footer */}
      {pageData.block_overrides?.footer !== 'hidden' && (
        <AetherBlockRenderer
          blockId={site.footer_block_id}
          variant={pageData.block_overrides?.footer || 'default'}
        />
      )}
    </div>
  );
}
```

---

## 8. Builder UI & Ergonomics Specification

### 8.1 Left Sidebar: "Pages" Tab
The visual designer sidebar incorporates a dedicated **"Pages"** drawer located above the element library:
* **Tree View Hierarchy**: Renders a nested tree showing `path`, `title`, and status dot:
  - 🟢 **Published**: Page is live in the active release with no uncommitted changes.
  - 🔵 **Ready**: Page is staged with a pinned revision ready for publication.
  - 🟡 **Draft**: Local edits exist that have not been marked ready.
* **Drag-and-Drop Nesting**: Users can drag pages vertically to reorder (`sort_order`) or drag horizontally with an indent to re-parent (`parent_id`). Re-parenting automatically updates the page's route prefix (e.g. dragging `/about` into `/company` updates it to `/company/about`).
* **Page Options Context Menu**:
  - `Set as Home`: Configures `is_home = true` and updates path to `/`.
  - `Page Settings`: Opens drawer for SEO title, description, OG image, and custom path slug.
  - `Duplicate Page`: Clones the page AST with a `-copy` suffix.
  - `Delete Page`: Checks for incoming links and prompts confirmation before deletion.

### 8.2 Canvas Global Block Framing
When rendering shared sections in the canvas (Header, Footer, Banner):
* **Bounding Accent Frame**: Rendered with an ice-blue/cyan border (`#0b6bcb`) and a prominent chip:
  `[ 🌐 Global Header — Edits affect all pages ]`
* **Isolated Editing Context**: Clicking on a global block enters "Block Focus Mode" with an explicit alert banner stating: *"You are editing a shared site block. Changes will take effect across 14 pages on the next site publish."*
* **Parameterized Variant Overrides**: In the Page Settings panel, editors can set variant flags for global blocks on that specific page without detaching from the block:
  - `default`: Normal appearance.
  - `transparent_overlay`: Header sits absolutely positioned over the hero section with a transparent background.
  - `minimal`: Hides secondary links, retaining only logo and primary CTA.
  - `hidden`: Completely suppresses the block (standard for custom landing pages).

---

## 9. Public Routing, Custom Domains & SEO

### 9.1 Route Resolution Flow
The public routing middleware handles requests via the following precedence order:

```mermaid
flowchart TD
    Req["Incoming Request (Host + Path)"] --> CheckHost{"Custom Domain in Host?"}
    CheckHost -->|Yes| ResolveDomain["Find site by settings->>'custom_domain'"]
    CheckHost -->|No| CheckPrefix{"Starts with /s/:siteSlug?"}
    CheckPrefix -->|Yes| ResolveSlug["Find site by slug"]
    CheckPrefix -->|No| FallbackStandalone["Serve Standalone /pages/:slug or 404"]
    
    ResolveDomain --> MatchPath{"Path matches site release?"}
    ResolveSlug --> MatchPath
    
    MatchPath -->|Exact Match| RenderPage["200 OK: Render Page from Active Release"]
    MatchPath -->|No Match| CheckRedirect{"Exists in page_redirects?"}
    
    CheckRedirect -->|Yes| DoRedirect["301/302 Redirect to to_path"]
    CheckRedirect -->|No| Custom404["404 Not Found (Render Site 404)"]
```

### 9.2 Redirect Pipeline (302 to 301 Grace Promotion)
When an editor changes a page path (e.g., from `/team` to `/our-team`):
1. A record is inserted into `page_redirects`:
   `INSERT INTO page_redirects (site_id, from_path, to_path, status_code) VALUES ($1, '/team', '/our-team', 302)`
2. For the first 24 hours, the server returns an HTTP 302 Temporary Redirect. A toast appears in the editor: *"Path updated. Previous URL redirects here. [Undo Path Change]"*.
3. If not undone after 24 hours, a scheduled background worker executes:
   `UPDATE page_redirects SET status_code = 301, promoted_at = NOW() WHERE created_at < NOW() - INTERVAL '24 hours' AND status_code = 302;`
4. This ensures search engines do not prematurely cache permanent redirects during active restructuring, but permanent link equity is preserved once changes stabilize.

### 9.3 Machine-Readable Metadata Endpoints
1. **Dynamic Sitemap (`/s/:siteSlug/sitemap.xml`)**:
   Iterates over the active release manifest where `noindex = false`, outputting standard XML sitemap format with `<loc>`, `<lastmod>`, and `<changefreq>`.
2. **LLM Machine Content Index (`/s/:siteSlug/llms.txt`)**:
   Generates a Markdown-formatted index of all public site pages with summaries and clear structured links to assist AI crawlers and indexing agents.

---

## 10. Security, Isolation & Validation Matrix

### 10.1 Security Guards
* **Path Traversal Defense**: All URL paths are normalized. Double slashes (`//`), directory traversal (`../`), null bytes (`%00`), and non-printable characters are stripped before route evaluation.
* **Reserved Route Namespaces**: Sites cannot use paths reserved by the CMS core: `/admin`, `/api`, `/auth`, `/static`, `/_next`, `/favicon.ico`.
* **CSS Injection Sanitization**: All user-provided CSS properties are validated against `ALLOWED_CSS_PROPERTIES`. Attribute injection, `@import` strings, and `expression(...)` patterns trigger immediate validation failure.

### 10.2 Verification Matrix

| Scenario | Test Method | Expected Result | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **Circular Hierarchy** | Attempt to set Page A's parent to Page B when Page B is child of Page A | Database trigger raises exception `Hierarchy cycle detected` | HTTP 400 Bad Request; database state unchanged |
| **Draft Leak in Release** | Page `/pricing` is marked `draft`; Site is published | Release manifest does not contain `/pricing`; public request returns 404 | Only `ready` pages appear in active release |
| **CSS Scope Leakage** | Page A defines `h1 { color: red }` | Rule compiles to `.ae-page-{id} .node-{id} h1` | Page B heading remains unaffected |
| **Instant Rollback** | Release v2 deployed with defects; rollback triggered to v1 | `sites.active_release_id` flipped to v1 release ID | Response latency < 20ms; public site serves v1 immediately |
| **Legacy Page Isolation** | Query `/pages/legacy-page` with `site_id IS NULL` | Page loads via standalone renderer without site theme or layout | Zero regression on existing standalone pages |
| **Redirect Chain Flattening** | Redirect A → B already exists; Page B path updated to C | Pipeline flattens existing redirect to A → C | Zero 2-hop redirect chains |

---

## 11. Implementation Plan

```mermaid
flowchart LR
    P1["Phase 1: DB Migration & Models"] --> P2["Phase 2: 3-Layer CSS Compiler"]
    P2 --> P3["Phase 3: Release Engine & API"]
    P3 --> P4["Phase 4: Builder Tree & Canvas UI"]
    P4 --> P5["Phase 5: Public SPA Runtime & SEO"]
```

* **Phase 1: Database Migration & Schema Foundations**
  - Run `0002_multipage_sites.sql` migration.
  - Define SQLAlchemy models for `Site`, `SiteBlock`, `SiteRelease`, `PageRedirect`.
  - Add hierarchy relationship properties to `Page`.
* **Phase 2: Three-Layer Scoped CSS Compiler**
  - Extend `app.services.css_compiler` to support `compile_theme_tokens` and `compile_scoped_stylesheet`.
  - Implement AST property sanitization and SHA-256 hash generation.
* **Phase 3: Release Engine & Backend API Endpoints**
  - Create `/api/sites` CRUD routes.
  - Implement `/api/sites/{id}/publish` with atomic snapshot creation.
  - Build pre-flight canary validation and dead-link checker.
* **Phase 4: Builder UI & Page Hierarchy Drawer**
  - Add "Pages" tree drawer to left sidebar with drag-and-drop reordering.
  - Build global block bounding box and "Block Focus Mode".
  - Add TopBar site switcher and pre-publish modal.
* **Phase 5: Public SPA Delivery Runtime & SEO**
  - Mount `/s/:siteSlug/*` catch-all route with React 19 `<style precedence>` tags.
  - Implement link hover/focus prefetching.
  - Add dynamic `/sitemap.xml` and `/llms.txt` endpoints.
