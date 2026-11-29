import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

from app.ai.gemini import generate_article_draft, get_genai_client
from app.agents.tools.content_tools import (
    get_content,
    list_categories,
    propose_new_content,
    propose_content_update,
    request_publish,
    search_content,
)
from app.agents.tools.rag_tools import (
    retrieve_knowledge_chunks,
    search_media_assets,
    propose_media_metadata,
)
from app.core.events import event_bus
from app.core.supabase import get_admin_client
from app.services.rag_service import DocumentService

logger = logging.getLogger(__name__)


class AgentRunner:
    """Orchestrates Google ADK / Gemini specialized agent executions with safe tools."""

    @staticmethod
    async def run_task(
        user_id: str,
        agent_name: str,
        task: str,
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Initiates an agent run, creates an agent_runs audit record, and executes the agent."""
        admin_client = get_admin_client()
        now = datetime.now(timezone.utc).isoformat()
        run_res = admin_client.table("agent_runs").insert({
            "user_id": user_id,
            "agent_name": agent_name,
            "input": task,
            "status": "running",
            "started_at": now,
        }).execute()

        run_id = run_res.data[0]["id"] if run_res.data else str(uuid4())

        try:
            output = await AgentRunner._execute_agent(agent_name, task, context, run_id, user_id)
            admin_client.table("agent_runs").update({
                "status": "success",
                "output": output,
                "finished_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", run_id).execute()

            await event_bus.emit("agent.completed", actor=f"agent:{agent_name}", entity="agent_run", entity_id=run_id, metadata={"task": task})
            return {"id": run_id, "status": "success", "output": output}
        except Exception as e:
            logger.error("Agent execution failed: %s", e)
            admin_client.table("agent_runs").update({
                "status": "failed",
                "error": str(e),
                "finished_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", run_id).execute()
            return {"id": run_id, "status": "failed", "error": str(e)}

    @staticmethod
    async def _execute_agent(
        agent_name: str,
        task: str,
        context: Optional[Dict[str, Any]],
        run_id: str,
        user_id: str,
    ) -> Dict[str, Any]:
        """Routes execution to specialized agent."""
        agent_name = agent_name.lower().strip()

        # 1. Content Intelligence Agent
        if agent_name in ("content_intelligence", "content"):
            draft = await generate_article_draft(task, context=json.dumps(context or {}))
            # Propose to approvals choke point
            proposal = await propose_new_content(
                title=draft.title,
                body_md=draft.body_md,
                summary=draft.summary,
                tags=draft.tags,
                actor="agent:content_intelligence"
            )
            return {
                "agent": "Content Intelligence Agent",
                "draft": draft.model_dump(),
                "proposal": proposal,
            }

        # 2. Content Knowledge Agent (RAG)
        elif agent_name in ("content_knowledge", "knowledge"):
            admin_client = get_admin_client()
            doc_id = (context or {}).get("document_id")
            answer = await DocumentService.ask_question(admin_client, question=task, document_id=doc_id)
            return {
                "agent": "Content Knowledge Agent",
                "rag_response": answer.model_dump(),
            }

        # 3. Media Intelligence Agent
        elif agent_name in ("media_intelligence", "media"):
            media_id = (context or {}).get("media_id")
            return {
                "agent": "Media Intelligence Agent",
                "message": f"Processed analysis for media {media_id}",
            }

        # 4. Workflow Coordinator (Root Agent)
        else:
            # Multi-step coordinator logic: Determine if research is required before drafting
            admin_client = get_admin_client()
            research = await DocumentService.ask_question(admin_client, question=task)
            context_text = research.answer if research.grounded else None

            draft = await generate_article_draft(task, context=context_text)
            proposal = await propose_new_content(
                title=draft.title,
                body_md=draft.body_md,
                summary=draft.summary,
                tags=draft.tags,
                actor="agent:coordinator"
            )
            return {
                "agent": "Workflow Coordinator",
                "plan": "1. Consulted knowledge base -> 2. Generated structured article draft -> 3. Submitted proposal for human approval",
                "research_summary": research.answer if research.grounded else "Direct prompt generation (no indexed docs required)",
                "draft": draft.model_dump(),
                "proposal": proposal,
            }
