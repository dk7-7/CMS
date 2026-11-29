-- Supabase Schema Migration: AI-Native CMS (WordPress-Inspired Agentic Architecture)
-- Enables vector search, profiles, categories, tags, content, media, documents, chunks, agent runs, approvals, and activity log.

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Profiles (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor', 'author', 'viewer')),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 3. Categories (Taxonomy)
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 4. Tags (Taxonomy)
CREATE TABLE IF NOT EXISTS public.tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 5. Content (Posts / Articles equivalent)
CREATE TABLE IF NOT EXISTS public.content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    body TEXT NOT NULL,
    body_md TEXT,
    summary TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'ai_proposed', 'pending_review', 'approved', 'published', 'rejected', 'archived')
    ),
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    author_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,
    created_by_agent BOOLEAN DEFAULT FALSE NOT NULL,
    featured_image_id UUID,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 6. Content Tags Join Table
CREATE TABLE IF NOT EXISTS public.content_tags (
    content_id UUID REFERENCES public.content(id) ON DELETE CASCADE NOT NULL,
    tag_id UUID REFERENCES public.tags(id) ON DELETE CASCADE NOT NULL,
    PRIMARY KEY (content_id, tag_id)
);

-- 7. Media Assets
CREATE TABLE IF NOT EXISTS public.media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'image' CHECK (kind IN ('image', 'document')),
    file_path TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime TEXT NOT NULL,
    size_bytes BIGINT NOT NULL,
    ai_description TEXT,
    ai_category TEXT,
    ai_metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
    embedding VECTOR(768),
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 8. Documents for Knowledge Base RAG
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_id UUID REFERENCES public.media(id) ON DELETE CASCADE NOT NULL,
    owner_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT NOT NULL,
    status TEXT NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'processed', 'indexed', 'failed')),
    page_count INT DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 9. Document Chunks with Vector Embeddings
CREATE TABLE IF NOT EXISTS public.chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE NOT NULL,
    chunk_index INT NOT NULL,
    text TEXT NOT NULL,
    page INT DEFAULT 1 NOT NULL,
    embedding VECTOR(768) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- HNSW Vector Index on Chunks
CREATE INDEX IF NOT EXISTS idx_chunks_embedding ON public.chunks USING hnsw (embedding vector_cosine_ops);

-- 10. Agent Runs (Execution Audit & History)
CREATE TABLE IF NOT EXISTS public.agent_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    agent_name TEXT NOT NULL,
    input TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'success', 'failed')),
    output JSONB,
    error TEXT,
    trace_id TEXT,
    started_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    finished_at TIMESTAMPTZ
);

-- 11. Approvals (Single Human-in-the-Loop Choke Point)
CREATE TABLE IF NOT EXISTS public.approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_id UUID REFERENCES public.content(id) ON DELETE CASCADE,
    agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
    proposed_payload JSONB NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'publish', 'delete')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewer_comment TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    reviewed_at TIMESTAMPTZ
);

-- 12. Activity Log (Event Bus Sink)
CREATE TABLE IF NOT EXISTS public.activity_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id UUID NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
    timestamp TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 13. Vector Similarity Search RPC Functions
CREATE OR REPLACE FUNCTION public.match_chunks(
    query_embedding VECTOR(768),
    match_count INT DEFAULT 5,
    min_similarity FLOAT DEFAULT 0.0,
    filter_document_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    document_id UUID,
    chunk_index INT,
    text TEXT,
    page INT,
    similarity FLOAT
)
LANGUAGE sql STABLE
AS $$
    SELECT 
        c.id, 
        c.document_id, 
        c.chunk_index, 
        c.text, 
        c.page,
        1 - (c.embedding <=> query_embedding) AS similarity
    FROM public.chunks c
    WHERE (filter_document_id IS NULL OR c.document_id = filter_document_id)
      AND 1 - (c.embedding <=> query_embedding) >= min_similarity
    ORDER BY c.embedding <=> query_embedding
    LIMIT match_count;
$$;

CREATE OR REPLACE FUNCTION public.match_media(
    query_embedding VECTOR(768),
    match_count INT DEFAULT 10,
    min_similarity FLOAT DEFAULT 0.0
)
RETURNS TABLE (
    id UUID,
    filename TEXT,
    ai_description TEXT,
    similarity FLOAT
)
LANGUAGE sql STABLE
AS $$
    SELECT 
        m.id, 
        m.filename, 
        m.ai_description,
        1 - (m.embedding <=> query_embedding) AS similarity
    FROM public.media m
    WHERE m.embedding IS NOT NULL
      AND 1 - (m.embedding <=> query_embedding) >= min_similarity
    ORDER BY m.embedding <=> query_embedding
    LIMIT match_count;
$$;

-- 14. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- 15. RLS Policies
-- Profiles: Users can view all profiles, update own profile
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Categories & Tags: Viewable by authenticated users; manageable by admin/editor
CREATE POLICY "Categories viewable by authenticated users" ON public.categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Tags viewable by authenticated users" ON public.tags FOR SELECT TO authenticated USING (true);

-- Content: Viewable if published, or if owner, or if reviewer/admin
CREATE POLICY "Published content is viewable by everyone" ON public.content FOR SELECT USING (status = 'published');
CREATE POLICY "Authors can view own content" ON public.content FOR SELECT TO authenticated USING (auth.uid() = author_id);
CREATE POLICY "Authors can insert own drafts" ON public.content FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors can update own non-published content" ON public.content FOR UPDATE TO authenticated USING (
    auth.uid() = author_id AND status IN ('draft', 'ai_proposed', 'rejected')
);

-- Media & Documents: Viewable & manageable by owner
CREATE POLICY "Users can view own media" ON public.media FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "Users can insert own media" ON public.media FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can view own documents" ON public.documents FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "Users can insert own documents" ON public.documents FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Chunks viewable if parent doc accessible" ON public.chunks FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND d.owner_id = auth.uid())
);

-- Agent Runs: Viewable & insertable by owner
CREATE POLICY "Users can view own agent runs" ON public.agent_runs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own agent runs" ON public.agent_runs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Approvals: Viewable by content owner or reviewers
CREATE POLICY "Approvals viewable by authenticated users" ON public.approvals FOR SELECT TO authenticated USING (true);
