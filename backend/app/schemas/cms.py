from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# ==========================================
# Content Schemas
# ==========================================

class ContentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    body: str = Field(..., description="HTML or TipTap JSON string")
    body_md: Optional[str] = Field(None, description="Markdown or HTML representation")
    content_type: Optional[str] = Field("markdown", description="Content format: 'markdown' or 'html'")
    summary: Optional[str] = None
    category_id: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    featured_image_id: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    canonical_url: Optional[str] = None
    ai_provenance: Optional[Dict[str, Any]] = None


class ContentCreate(ContentBase):
    slug: Optional[str] = None
    status: Optional[str] = "published"


class ContentUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    body: Optional[str] = None
    body_md: Optional[str] = None
    content_type: Optional[str] = None
    summary: Optional[str] = None
    category_id: Optional[str] = None
    tags: Optional[List[str]] = None
    featured_image_id: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    canonical_url: Optional[str] = None
    ai_provenance: Optional[Dict[str, Any]] = None


class ContentResponse(ContentBase):
    id: str
    slug: str
    status: str
    author_id: str
    created_by_agent: bool
    ai_provenance: Optional[Dict[str, Any]] = None
    published_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# ==========================================
# Taxonomies
# ==========================================

class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    slug: Optional[str] = None
    description: Optional[str] = None


class CategoryResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: Optional[str] = None


class TagCreate(BaseModel):
    name: str
    slug: Optional[str] = None


class TagResponse(BaseModel):
    id: str
    name: str
    slug: str


# ==========================================
# Approvals (The Safety Choke Point)
# ==========================================

class ApprovalCreate(BaseModel):
    content_id: Optional[str] = None
    agent_run_id: Optional[str] = None
    proposed_payload: Dict[str, Any]
    action: str = Field(..., pattern="^(create|update|publish|delete)$")


class ApprovalUpdate(BaseModel):
    proposed_payload: Dict[str, Any]


class ApprovalDecision(BaseModel):
    reviewer_comment: Optional[str] = None


class ApprovalResponse(BaseModel):
    id: str
    content_id: Optional[str] = None
    agent_run_id: Optional[str] = None
    proposed_payload: Dict[str, Any]
    action: str
    status: str
    reviewer_id: Optional[str] = None
    reviewer_comment: Optional[str] = None
    created_at: datetime
    reviewed_at: Optional[datetime] = None


# ==========================================
# Media Schemas
# ==========================================

class MediaResponse(BaseModel):
    id: str
    owner_id: str
    kind: str
    file_path: str
    filename: str
    mime: str
    size_bytes: int
    ai_description: Optional[str] = None
    ai_category: Optional[str] = None
    ai_metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    signed_url: Optional[str] = None


# ==========================================
# Knowledge Base & RAG Schemas
# ==========================================

class DocumentResponse(BaseModel):
    id: str
    media_id: str
    owner_id: str
    status: str
    page_count: int
    created_at: datetime


class RagAskRequest(BaseModel):
    question: str
    document_id: Optional[str] = None
    min_similarity: float = 0.65
    top_k: int = 5


class RagSource(BaseModel):
    doc_id: str
    filename: str
    page: int
    chunk_id: str
    similarity: float


class RagAnswerResponse(BaseModel):
    answer: str
    sources: List[RagSource] = Field(default_factory=list)
    grounded: bool = True


# ==========================================
# Agent Run Schemas
# ==========================================

class AgentRunRequest(BaseModel):
    agent_name: str = Field(..., description="coordinator, content_intelligence, media_intelligence, or content_knowledge")
    task: str = Field(..., min_length=1)
    context: Optional[Dict[str, Any]] = None


class AgentRunResponse(BaseModel):
    id: str
    agent_name: str
    task: str
    status: str
    output: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    trace_id: Optional[str] = None
    started_at: datetime
    finished_at: Optional[datetime] = None


# ==========================================
# Agent Structured Outputs (Pydantic DTOs for ADK)
# ==========================================

class ArticleDraft(BaseModel):
    title: str
    summary: str
    outline: List[str]
    body_md: str
    tags: List[str]
    category_slug: Optional[str] = None


class ImageAnalysis(BaseModel):
    description: str
    objects: List[str]
    category: str
    keywords: List[str]


# ==========================================
# User Auth Schemas
# ==========================================

class UserRegisterRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=8, max_length=100)
    full_name: Optional[str] = "CMS Contributor"
    role: Optional[str] = Field("user", description="user role")


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=100)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(86400, description="Token validity duration in seconds (exactly 24 hours)")
    expires_at: int = Field(..., description="Unix timestamp (UTC) when the token expires")
    user: Dict[str, Any]
