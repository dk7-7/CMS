-- Supabase Seed Data: AI-Native CMS
-- Seeds default editorial categories and tags

INSERT INTO public.categories (name, slug, description) VALUES
('Technology', 'technology', 'Software platforms, cloud infrastructure, and modern tooling.'),
('AI & Research', 'ai-research', 'Artificial intelligence, agents, embeddings, and RAG systems.'),
('Engineering', 'engineering', 'Architecture, backend design, security, and best practices.'),
('Product', 'product', 'Product strategy, launches, release notes, and user guides.'),
('Operations', 'operations', 'Governance, editorial workflows, compliance, and playbooks.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.tags (name, slug) VALUES
('Generative AI', 'generative-ai'),
('FastAPI', 'fastapi'),
('Next.js', 'nextjs'),
('Supabase', 'supabase'),
('Google ADK', 'google-adk'),
('pgvector', 'pgvector'),
('Architecture', 'architecture')
ON CONFLICT (slug) DO NOTHING;
