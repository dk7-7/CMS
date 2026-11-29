# AI-Native Content Management System (AetherCMS)

An enterprise-ready **AI-Native Content Management System** borrowing the best architectural concepts from **WordPress.org** (Posts, Pages, Media, Taxonomies, Hooks Event Bus, and WP-CLI style management) combined with **Google Agent Development Kit (ADK)**, **Google Gemini**, **Supabase (PostgreSQL + pgvector + Auth + Storage)**, and **Model Context Protocol (MCP)**.

---

## The Central Design Rule

> **Agents call tools $\rightarrow$ Tools call services $\rightarrow$ Services enforce permissions and create approvals $\rightarrow$ Only humans approve and publish.**

- **Controlled Tools**: Agents have zero direct database access and write strictly to the Human Approval Queue.
- **Safety Choke Point**: There is **no tool** for `publish_content` or `delete_content`. Publishing exists only as an explicit endpoint called by a human editor or administrator.

---

## Project Structure

```text
CMS/
├── supabase/
│   ├── migrations/
│   │   └── 20261117000001_initial_schema.sql  # Profiles, content, media, pgvector, approvals
│   └── seed.sql                               # Default categories and tags
├── backend/
│   ├── manage.py                              # WP-CLI style management utility (seed, status, run-agent)
│   ├── requirements.txt
│   ├── tests/
│   │   └── test_agent_guardrails.py           # Verification of no-publish tool boundaries
│   └── app/
│       ├── main.py                            # FastAPI entrypoint & router assembly
│       ├── core/
│       │   ├── config.py                      # Supabase & Gemini environment configuration
│       │   ├── events.py                      # WordPress-inspired Hooks / Internal Event Bus
│       │   ├── security.py                    # Supabase JWT signature verification & RBAC
│       │   └── supabase.py                    # User-scoped & admin Supabase client factories
│       ├── api/
│       │   ├── content.py                     # CRUD, ?format=md, request-review, human publish
│       │   ├── approvals.py                   # Single safety choke point (diff review, approve, reject)
│       │   ├── media.py                       # File uploads, signed URLs, semantic vector search
│       │   ├── knowledge.py                   # PDF extraction, chunking, Gemini embeddings, RAG Q&A
│       │   ├── agents.py                      # Multi-agent task execution & runs feed
│       │   └── dashboard.py                   # Operations metrics & activity audit log
│       ├── services/
│       │   ├── content_service.py             # Content status state machine & slug generator
│       │   ├── approval_service.py            # Human-in-the-loop review execution
│       │   ├── media_service.py               # Image validation & vector similarity search
│       │   ├── rag_service.py                 # Document indexing & cited Q&A synthesis
│       │   └── activity_service.py            # Event bus audit logger
│       ├── ai/
│       │   └── gemini.py                      # Gemini generation, vision, and embeddings
│       ├── agents/
│       │   ├── runner.py                      # Google ADK agent runner
│       │   └── tools/
│       │       ├── content_tools.py           # Safe propose-only tools
│       │       └── rag_tools.py               # Read-only knowledge retrieval tools
│       └── mcp_server/
│           └── server.py                      # FastMCP server exposing read-only and proposal tools
└── frontend/
    └── src/
        ├── lib/
        │   ├── supabase.ts                    # @supabase/supabase-js (Auth & session only)
        │   └── api.ts                         # Axios client with automated Bearer JWT injection
```

---

## Quick Start & Verification

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

### 2. Run WP-CLI Style Management

```bash
cd backend
# Check system status
python manage.py status

# Seed default taxonomies (Categories & Tags)
python manage.py seed

# Run an agent flow headless
python manage.py run-agent --agent coordinator --task "Summarize recent advances in Generative AI"
```

### 3. Start the Backend API

```bash
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Open Swagger UI: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 4. Run Security & Guardrail Tests

```bash
cd backend
python -m pytest tests/test_agent_guardrails.py
```
*(All 3 tests verify that agents cannot publish or delete content and that all mutations route through the Human Approval Queue).*
