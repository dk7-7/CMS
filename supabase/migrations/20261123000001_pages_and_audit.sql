-- ==============================================================================
-- AetherCMS Migration: 20261123000001_pages_and_audit.sql
-- Adds:
--  1. Dedicated Visual Pages table (public.pages) with native JSONB
--  2. Dedicated Page Revisions table (public.page_revisions) with native JSONB
--  3. Immutability trigger on public.activity_log (append-only enforcement)
--  4. Telemetry Dead-Letter Queue (public.event_dead_letter)
--  5. Performance indexes on slugs, statuses, author IDs, and revisions
-- ==============================================================================

-- 1. Dedicated Visual Pages Table
CREATE TABLE IF NOT EXISTS public.pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'draft',
    json_tree JSONB NOT NULL,
    seo_meta JSONB,
    compiled_css TEXT,
    css_hash VARCHAR(64),
    author_id UUID NOT NULL REFERENCES public.profiles(id),
    current_revision_id UUID,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT ck_page_status CHECK (status IN ('draft', 'pending_review', 'approved', 'published'))
);

-- 2. Dedicated Page Revisions Table
CREATE TABLE IF NOT EXISTS public.page_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_id UUID NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
    revision_number INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    json_tree JSONB NOT NULL,
    compiled_css TEXT,
    css_hash VARCHAR(64),
    is_pinned BOOLEAN DEFAULT FALSE,
    note VARCHAR(255),
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_page_revision UNIQUE (page_id, revision_number)
);

-- RLS policies for pages & page_revisions
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'pages' AND policyname = 'Public pages viewable by everyone') THEN
        CREATE POLICY "Public pages viewable by everyone" ON public.pages FOR SELECT USING (status = 'published');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'pages' AND policyname = 'Pages viewable by authenticated users') THEN
        CREATE POLICY "Pages viewable by authenticated users" ON public.pages FOR SELECT TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'pages' AND policyname = 'Pages manageable by author or admin') THEN
        CREATE POLICY "Pages manageable by author or admin" ON public.pages FOR ALL TO authenticated USING (
            auth.uid() = author_id OR EXISTS (
                SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'editor')
            )
        );
    END IF;
END $$;

ALTER TABLE public.page_revisions ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'page_revisions' AND policyname = 'Revisions viewable by authenticated users') THEN
        CREATE POLICY "Revisions viewable by authenticated users" ON public.page_revisions FOR SELECT TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'page_revisions' AND policyname = 'Revisions insertable by authenticated users') THEN
        CREATE POLICY "Revisions insertable by authenticated users" ON public.page_revisions FOR INSERT TO authenticated WITH CHECK (true);
    END IF;
END $$;

-- 3. Immutability Trigger for Audit Trail
CREATE OR REPLACE FUNCTION public.protect_activity_log()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'activity_log is append-only. UPDATE, DELETE, and TRUNCATE operations are prohibited.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_activity_log_immutable ON public.activity_log;
CREATE TRIGGER trg_activity_log_immutable
BEFORE UPDATE OR DELETE OR TRUNCATE ON public.activity_log
FOR EACH STATEMENT EXECUTE FUNCTION public.protect_activity_log();

-- 4. Telemetry Dead-Letter Queue Table
CREATE TABLE IF NOT EXISTS public.event_dead_letter (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_name VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    error_message TEXT NOT NULL,
    retry_count INT DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.event_dead_letter ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'event_dead_letter' AND policyname = 'Dead letter viewable by admins') THEN
        CREATE POLICY "Dead letter viewable by admins" ON public.event_dead_letter FOR SELECT TO authenticated USING (
            EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
        );
    END IF;
END $$;

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_pages_slug ON public.pages(slug);
CREATE INDEX IF NOT EXISTS idx_pages_status ON public.pages(status);
CREATE INDEX IF NOT EXISTS idx_pages_author ON public.pages(author_id);
CREATE INDEX IF NOT EXISTS idx_page_revisions_lookup ON public.page_revisions(page_id, revision_number DESC);
CREATE INDEX IF NOT EXISTS idx_page_revisions_created ON public.page_revisions(page_id, created_at DESC);
