-- ==============================================================================
-- AetherCMS Migration: 20261118000001_revisions_and_audit_hardening.sql
-- Adds:
--  1. content_revisions table for live diffs and rollback
--  2. activity_log audit hardening with hash chaining columns
--  3. High-performance composite indexes
--  4. Full-Text Search tsvector on chunks for Hybrid Search
--  5. match_chunks_hybrid RPC function for Reciprocal Rank Fusion (RRF)
-- ==============================================================================

-- 1. Content Revisions Table
CREATE TABLE IF NOT EXISTS public.content_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_id UUID NOT NULL REFERENCES public.content(id) ON DELETE CASCADE,
    revision_number INT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    body_md TEXT,
    summary TEXT,
    author_id UUID REFERENCES public.profiles(id),
    change_reason TEXT DEFAULT 'Editorial revision',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT content_revisions_unique_rev UNIQUE (content_id, revision_number)
);

-- RLS for content_revisions
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Content revisions viewable by authenticated users" 
    ON public.content_revisions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Content revisions insertable by authenticated users" 
    ON public.content_revisions FOR INSERT TO authenticated WITH CHECK (true);

-- 2. Activity Log Hardening (Append-Only & Hash Chaining)
ALTER TABLE public.activity_log 
    ADD COLUMN IF NOT EXISTS actor_type TEXT DEFAULT 'user',
    ADD COLUMN IF NOT EXISTS prev_hash TEXT,
    ADD COLUMN IF NOT EXISTS record_hash TEXT;

-- Restrict activity_log to append-only (No updates or deletes)
REVOKE UPDATE, DELETE ON public.activity_log FROM public, authenticated;

-- 3. Composite & Performance Indexes
CREATE INDEX IF NOT EXISTS idx_content_status_published ON public.content(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_slug ON public.content(slug);
CREATE INDEX IF NOT EXISTS idx_revisions_content ON public.content_revisions(content_id, revision_number DESC);

-- 4. Full-Text Search on chunks for Hybrid RAG
ALTER TABLE public.chunks 
    ADD COLUMN IF NOT EXISTS tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED;

CREATE INDEX IF NOT EXISTS idx_chunks_tsv ON public.chunks USING GIN(tsv);

-- 5. match_chunks_hybrid RPC: Reciprocal Rank Fusion (RRF) combining dense vector & FTS
CREATE OR REPLACE FUNCTION match_chunks_hybrid(
    query_text TEXT,
    query_embedding vector(768),
    match_count INT DEFAULT 5,
    filter_document_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    document_id UUID,
    chunk_index INT,
    page INT,
    text TEXT,
    dense_similarity FLOAT,
    text_rank FLOAT,
    rrf_score FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH dense_search AS (
        SELECT 
            c.id,
            c.document_id,
            c.chunk_index,
            c.page,
            c.text,
            (1 - (c.embedding <=> query_embedding))::FLOAT AS dense_sim,
            ROW_NUMBER() OVER (ORDER BY c.embedding <=> query_embedding) AS dense_rank
        FROM public.chunks c
        WHERE (filter_document_id IS NULL OR c.document_id = filter_document_id)
        LIMIT match_count * 2
    ),
    sparse_search AS (
        SELECT 
            c.id,
            c.document_id,
            c.chunk_index,
            c.page,
            c.text,
            ts_rank_cd(c.tsv, plainto_tsquery('english', query_text))::FLOAT AS fts_rank,
            ROW_NUMBER() OVER (ORDER BY ts_rank_cd(c.tsv, plainto_tsquery('english', query_text)) DESC) AS sparse_rank
        FROM public.chunks c
        WHERE c.tsv @@ plainto_tsquery('english', query_text)
          AND (filter_document_id IS NULL OR c.document_id = filter_document_id)
        LIMIT match_count * 2
    )
    SELECT 
        COALESCE(d.id, s.id) AS id,
        COALESCE(d.document_id, s.document_id) AS document_id,
        COALESCE(d.chunk_index, s.chunk_index) AS chunk_index,
        COALESCE(d.page, s.page) AS page,
        COALESCE(d.text, s.text) AS text,
        COALESCE(d.dense_sim, 0.0) AS dense_similarity,
        COALESCE(s.fts_rank, 0.0) AS text_rank,
        -- RRF Formula: 1 / (60 + dense_rank) + 1 / (60 + sparse_rank)
        (COALESCE(1.0 / (60.0 + d.dense_rank), 0.0) + COALESCE(1.0 / (60.0 + s.sparse_rank), 0.0))::FLOAT AS rrf_score
    FROM dense_search d
    FULL OUTER JOIN sparse_search s ON d.id = s.id
    ORDER BY rrf_score DESC
    LIMIT match_count;
END;
$$;
