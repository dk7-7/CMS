from typing import Any, Dict, List
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status

from app.agents.runner import AgentRunner
from app.core.rate_limit import check_ai_rate_limit
from app.core.security import get_current_user, require_roles
from app.schemas.cms import AgentRunRequest, AgentRunResponse

router = APIRouter(prefix="/agents", tags=["Google ADK Multi-Agent Orchestration"])


@router.get("", response_model=List[Dict[str, Any]])
async def list_available_agents():
    """Returns available specialized agents and descriptions."""
    return [
        {
            "name": "coordinator",
            "title": "Workflow Coordinator",
            "description": "Root multi-agent orchestrator. Analyzes intent, consults knowledge base, and coordinates specialist sub-agents.",
        },
        {
            "name": "content_intelligence",
            "title": "Content Intelligence Agent",
            "description": "Generates structured article drafts, outline suggestions, and SEO tags. Submits proposals to Human Approval Queue.",
        },
        {
            "name": "media_intelligence",
            "title": "Media Intelligence Agent",
            "description": "Inspects uploaded images with Gemini Vision, detects objects, and proposes visual metadata.",
        },
        {
            "name": "content_knowledge",
            "title": "Content Knowledge Agent",
            "description": "Answers questions strictly grounded in indexed PDF documents, citing [Doc, Page] references.",
        },
    ]


@router.post("/run", response_model=Dict[str, Any])
async def trigger_agent_run(
    payload: AgentRunRequest,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
    _rate_limit: None = Depends(check_ai_rate_limit),
):
    """Triggers an agent task. Returns execution result and approval tracking information."""
    return await AgentRunner.run_task(
        user_id=user["id"],
        agent_name=payload.agent_name,
        task=payload.task,
        context=payload.context,
    )


@router.get("/runs", response_model=List[Dict[str, Any]])
async def list_agent_runs(
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Lists audit history of agent runs."""
    client = user["supabase"]
    res = client.table("agent_runs").select("*").order("started_at", desc=True).limit(50).execute()
    return res.data or []


@router.get("/runs/{run_id}", response_model=Dict[str, Any])
async def get_agent_run(
    run_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor", "author")),
):
    """Retrieve status and output of a specific agent run."""
    client = user["supabase"]
    res = client.table("agent_runs").select("*").eq("id", run_id).execute()
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent run not found")
    return res.data[0]
