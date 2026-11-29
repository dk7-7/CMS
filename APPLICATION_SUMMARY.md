# AetherCMS — Comprehensive Application Summary

**An AI-Native Content Management System with Editorial Governance**  
*Borrowing WordPress architectural patterns (Content, Taxonomies, Hooks, WP-CLI, `?format=md`) powered by Google ADK multi-agent patterns and Supabase.*

---

## 1. Executive Summary

**AetherCMS** is an open-source, AI-native CMS designed to bridge the gap between traditional editorial management and autonomous generative agent workflows. 

While legacy CMS platforms struggle with uncontrolled AI plugins that directly write to production databases, AetherCMS introduces a fundamental **Safety Choke Point**:
> **Agents propose drafts; human editors review, approve, and publish.**

By pairing Google's **Agent Development Kit (ADK)** architectural patterns and **Gemini 3.5** models with **Supabase** (Postgres + pgvector + Auth + Storage), AetherCMS provides:
- Autonomous article drafting (typically ~2.5s p50 measured latency) with structured outlines, excerpts, and tags.
- Grounded RAG knowledge synthesis from uploaded PDF documentation with source citation.
- Semantic vector search across multimodal images (via AI descriptions) and indexed documents.
- A decoupled, WordPress-style Hook Event Bus for system-wide telemetry with SHA-256 hash chaining.
- Public markdown syndication (`?format=md` and `Accept: text/markdown`) for external LLMs and search engines.
- Revision history with unified diff inspection and one-click rollback.

---

## 2. High-Level Architecture

```mermaid
flowchart TD
    subgraph Frontend["React 19 + TypeScript (Vite)"]
        UI["Admin Dashboard & Editorial Studio"]
        AuthUI["Auth & Safe Registration (Author/Viewer)"]
        ApprovalUI["Human Approval Queue with Live Diffs"]
        RevisionUI["Revision History & Rollback Drawer"]
    end

    subgraph Backend["FastAPI Backend (Python 3.12)"]
        API["REST API Router (/api/v1 + legacy /api)"]
        EventBus["Hook Event Bus (WordPress-Style Actions)"]
        Security["JWT & Granular RBAC Layer"]
        RateLimit["AI Quota & Cost Protection Middleware"]
        Sanitizer["Anti-XSS Content Sanitizer (Bleach)"]
        Services["Content, Approval, Media, Revision & RAG Services"]
    end

    subgraph AI["Google AI & ADK"]
        GeminiFast["Gemini 3.5 Flash-Lite (Fast Editorial Drafting)"]
        GeminiEmbed["Gemini Embedding 001 (L2-Normalized 768-Dim Dense Vectors)"]
    end

    subgraph Supabase["Supabase Cloud Platform"]
        PG["PostgreSQL 15+ (Database)"]
        PGVector["pgvector (Dense Vector Search)"]
        FTS["Full-Text Search (tsvector + GIN Indexing)"]
        Auth["Supabase Auth (JWT + Profiles)"]
        Storage["Storage Buckets (Media & Documents)"]
    end

    UI -->|"HTTP / REST"| API
    AuthUI -->|"POST /api/v1/auth/register"| API
    API --> Security
    API --> RateLimit
    API --> Sanitizer
    API --> Services
    Services --> EventBus
    EventBus -->|"Hash-Chained Audit Logs"| PG
    Services --> AI
    Services --> Supabase
    GeminiEmbed -->|"Normalized Embeddings"| PGVector
    PGVector -.->|"Reciprocal Rank Fusion"| FTS
```

---

## 3. Technology Stack

| Layer | Component | Description / Specification |
| :--- | :--- | :--- |
| **Backend Framework** | **FastAPI 0.115+** | Async Python backend mounted at `/api/v1` with `/api` alias. |
| **Language & Runtime** | **Python 3.12** | Typed Python with Pydantic v2 schemas and defensive fallbacks. |
| **Frontend Framework** | **React 19 + TypeScript** | Component architecture bundled via Vite with client-side routing. |
| **UI & Styling** | **Tailwind CSS + Lucide Icons** | Minimalist editorial theme (`#faf8f5`, `#2c221e`, `#7c583f`). |
| **Database & Vector** | **Supabase PostgreSQL** | PostgreSQL 15+ with `pgvector` and Full-Text Search. |
| **Authentication & RBAC**| **Supabase Auth** | JWT auth with backend admin provisioning (`email_confirm=True`). |
| **Security & Hygiene** | **Bleach + RateLimiter** | Script-tag stripping, anti-XSS sanitization, and sliding-window rate caps. |
| **Object Storage** | **Supabase Storage** | Buckets for `media` (images) and `documents` (PDFs). |
| **AI Intelligence** | **Google GenAI SDK** | `gemini-3.5-flash-lite` (drafting) & `gemini-embedding-001` (embeddings). |
| **Document Processing**| **PyMuPDF (fitz)** | Sliding-window text chunking with page-level provenance. |

---

## 4. Core Architectural Pillars

### 4.1 Safety Choke Point & Four-Eyes Principle
1. **Agent Proposals**: AI agents execute in background runs, returning typed `ArticleDraft` or `ImageAnalysis` schemas with AI provenance metadata.
2. **Pending Queue**: Instead of saving directly to `published`, the agent creates a proposal in `approvals`.
3. **Four-Eyes Enforcement**: Authors cannot approve their own submissions (`reviewer_id != author_id`), guaranteeing independent editorial oversight.
4. **Controlled Mutation**: Only human approvals trigger state progression to `approved` or `published`.

### 4.2 Explicit Content State Machine
The lifecycle of an article follows a strict, unambiguous progression:
$$\text{draft} \longrightarrow \text{pending\_review} \longrightarrow \text{approved} \longrightarrow \text{published}$$
- **Draft**: Editable by author; not visible publicly.
- **Pending Review**: Staged in Human Approval Queue; author edits locked.
- **Approved**: Authorized by an editor or admin; ready for publication.
- **Published**: Live and publicly readable via JSON or raw Markdown.

### 4.3 Content Revisions & Rollback
- Every approved change creates an immutable snapshot in `content_revisions`.
- Unified diff generation calculates additions and deletions between any two revisions.
- One-click rollback restores previous versions and generates an audit log entry.

### 4.4 WordPress-Inspired Hook Event Bus
- Subscribed listeners capture events (`content.created`, `approval.granted`, `agent.completed`, `auth.registered`).
- All events persist into `public.activity_log` with SHA-256 hash chaining (`record_hash`) and `actor_type` categorization (`user`, `agent`, `system`).

### 4.5 Public Syndication & Content Negotiation
- **Slug Lookups**: `GET /api/v1/content/slug/{slug}` allows public access by SEO slug.
- **Markdown Negotiation**: Serves raw Markdown when `?format=md` is passed or when the client sends header `Accept: text/markdown`.
- **Machine Feeds**: `/llms.txt` and `/sitemap.xml` provide automated discovery for search engines and external LLM crawlers.

### 4.6 Grounded Knowledge Base & Hybrid Search
- **L2 Vector Normalization**: 768-dimensional embeddings are normalized to unit magnitude before storage.
- **Hybrid Search (RRF)**: PostgreSQL RPC `match_chunks_hybrid` combines pgvector cosine similarity with full-text search (`ts_rank`) using Reciprocal Rank Fusion.
- **Strict Evidence Boundaries**: If retrieval confidence falls below threshold, the agent returns an explicit fallback stating information was not found.

---

## 5. User Roles & RBAC Matrix

| Capability | Admin | Editor | Author | Viewer |
| :--- | :---: | :---: | :---: | :---: |
| **Manage Users & Settings** | ✅ | ❌ | ❌ | ❌ |
| **Approve / Reject Queue** | ✅ | ✅ *(Four-Eyes)* | ❌ | ❌ |
| **Publish Live Articles** | ✅ | ✅ | ❌ | ❌ |
| **Run AI Agent Tools** | ✅ | ✅ | ✅ *(Rate Limited)* | ❌ |
| **Draft New Articles** | ✅ | ✅ | ✅ | ❌ |
| **Upload Media & Docs** | ✅ | ✅ | ✅ | ❌ |
| **View Revision Diffs & Rollback** | ✅ | ✅ | ❌ | ❌ |
| **Read Published Articles** | ✅ | ✅ | ✅ | ✅ |
| **Query Knowledge Base (RAG)** | ✅ | ✅ | ✅ | ✅ |

---

## 6. Key REST API Endpoints (`/api/v1`)

### Authentication & Users
- `POST /api/v1/auth/register`: Create account (forces `author` or `viewer` role).

### Content & Revisions
- `GET /api/v1/content`: List articles (with status & category filters).
- `GET /api/v1/content/{id}`: Fetch article (supports `?format=md` and `Accept: text/markdown`).
- `GET /api/v1/content/slug/{slug}`: Fetch published article by slug.
- `POST /api/v1/content`: Create draft (HTML is automatically sanitized).
- `PUT /api/v1/content/{id}`: Update draft.
- `POST /api/v1/content/{id}/request-review`: Submit draft to approval queue.
- `POST /api/v1/content/{id}/publish`: Publish approved article live.
- `GET /api/v1/content/{id}/revisions`: List revision history snapshots.
- `GET /api/v1/content/{id}/diff?from_rev=1&to_rev=2`: Get unified diff between revisions.
- `POST /api/v1/content/{id}/rollback/{rev}`: Rollback article to revision number.

### Approvals (Human Choke Point)
- `GET /api/v1/approvals`: List pending approvals.
- `POST /api/v1/approvals/{id}/approve`: Approve proposal (enforces four-eyes rule).
- `POST /api/v1/approvals/{id}/reject`: Reject proposal with comment.

### AI Agents & RAG
- `POST /api/v1/agents/run`: Trigger agent task (rate-limited sliding window).
- `GET /api/v1/agents/runs`: List agent execution telemetry.
- `POST /api/v1/knowledge/ask`: Grounded RAG query (rate-limited).
- `POST /api/v1/knowledge/documents`: Upload and chunk PDF documentation.

### Public Syndication & Telemetry
- `GET /llms.txt`: Machine-readable markdown index of published site content.
- `GET /sitemap.xml`: Search engine sitemap.
- `GET /health`: Server status and active Gemini model telemetry.
- `GET /api/v1/dashboard/stats`: Metric counters and activity timeline hooks.

---

## 7. Verification Summary

- **Pytest Suite**: 8 automated tests passed covering L2 normalization, XSS sanitization, slug cleaning, unified diff generation, rate limiting, and approval choke points.
- **Frontend Build**: TypeScript and Vite client compiled with 0 errors (`npm run build`).
- **Live CLI Endpoints**: Verified `/health`, `/llms.txt`, `/sitemap.xml`, and `Accept: text/markdown` content negotiation.
