-- ==============================================================================
-- AetherCMS Migration: 20261124000001_multipage_sites.sql
-- Extension: Multipage Websites for Visual Designer
-- Adds:
--  1. Sites table (sites) with theme tokens and navigation configuration
--  2. Site Blocks table (site_blocks) for global headers, footers, banners
--  3. Hierarchy and multi-page routing columns to public.pages
--  4. Deferrable circular foreign key for sites.home_page_id
--  5. Immutable Release Snapshots table (site_releases)
--  6. Page Redirects table (page_redirects) with 302-to-301 grace promotion
--  7. Hierarchy Acyclicity Guard (SQL Trigger via recursive CTE)
--  8. Partial unique indexes guaranteeing isolated standalone page compatibility
-- ==============================================================================

-- 1. Create Sites Table
CREATE TABLE IF NOT EXISTS public.sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    home_page_id UUID NULL,
    active_release_id UUID NULL,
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

-- 2. Create Site Blocks Table (Global Header, Footer, Announcement Bar)
CREATE TABLE IF NOT EXISTS public.site_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    block_type VARCHAR(40) NOT NULL DEFAULT 'custom',
    json_tree JSONB NOT NULL,
    compiled_css TEXT NULL,
    css_hash VARCHAR(64) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_site_block_name UNIQUE (site_id, name)
);

-- 3. Expand Pages Table for Hierarchical Multi-page
ALTER TABLE public.pages
    ADD COLUMN IF NOT EXISTS site_id UUID NULL REFERENCES public.sites(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS path VARCHAR(255) NULL,
    ADD COLUMN IF NOT EXISTS parent_id UUID NULL REFERENCES public.pages(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_home BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS show_in_nav BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS ready_revision_id UUID NULL,
    ADD COLUMN IF NOT EXISTS block_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Circular Foreign Key for Home Page (Deferrable)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_sites_home_page' AND table_name = 'sites'
    ) THEN
        ALTER TABLE public.sites
            ADD CONSTRAINT fk_sites_home_page
            FOREIGN KEY (home_page_id) REFERENCES public.pages(id) ON DELETE SET NULL
            DEFERRABLE INITIALLY DEFERRED;
    END IF;
END $$;

-- 5. Create Immutable Release Snapshots Table
CREATE TABLE IF NOT EXISTS public.site_releases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
    release_number INT NOT NULL,
    manifest JSONB NOT NULL,
    theme_css TEXT NOT NULL,
    theme_css_hash VARCHAR(64) NOT NULL,
    block_hashes JSONB NOT NULL DEFAULT '{}'::jsonb,
    published_by_id UUID NULL,
    change_summary TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_site_release_number UNIQUE (site_id, release_number)
);

-- Foreign Key from sites to active_release_id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'fk_sites_active_release' AND table_name = 'sites'
    ) THEN
        ALTER TABLE public.sites
            ADD CONSTRAINT fk_sites_active_release
            FOREIGN KEY (active_release_id) REFERENCES public.site_releases(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 6. Create Page Redirects Table
CREATE TABLE IF NOT EXISTS public.page_redirects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
    from_path VARCHAR(255) NOT NULL,
    to_path VARCHAR(255) NOT NULL,
    status_code INT NOT NULL DEFAULT 302,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    promoted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_site_from_path UNIQUE (site_id, from_path)
);

-- 7. Partial Unique Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_site_path
    ON public.pages (site_id, path)
    WHERE site_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_standalone_slug
    ON public.pages (slug)
    WHERE site_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_one_home_per_site
    ON public.pages (site_id)
    WHERE site_id IS NOT NULL AND is_home = TRUE;

CREATE INDEX IF NOT EXISTS idx_pages_tree_nav
    ON public.pages (site_id, parent_id, sort_order)
    WHERE site_id IS NOT NULL;

-- 8. Hierarchy Acyclicity Guard (SQL Trigger)
CREATE OR REPLACE FUNCTION public.check_page_hierarchy_cycle()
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
        FROM public.pages
        WHERE id = NEW.parent_id
        UNION ALL
        SELECT p.id, p.parent_id, l.depth + 1
        FROM public.pages p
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

DROP TRIGGER IF EXISTS trg_verify_page_acyclicity ON public.pages;
CREATE TRIGGER trg_verify_page_acyclicity
    BEFORE INSERT OR UPDATE OF parent_id ON public.pages
    FOR EACH ROW
    EXECUTE FUNCTION public.check_page_hierarchy_cycle();
