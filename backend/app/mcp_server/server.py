"""FastMCP Server for AI-Native CMS.

Exposes read-only tools and proposal endpoints over Model Context Protocol (MCP).
Can be accessed by any MCP-compatible client or Google ADK McpToolset.
"""

from typing import Any, Dict, List, Optional
from fastmcp import FastMCP

from app.core.supabase import get_admin_client
from app.services.content_service import ContentService
from app.services.rag_service import DocumentService
from app.agents.tools.content_tools import propose_new_content

mcp = FastMCP("ai-native-cms")


@mcp.tool()
async def search_cms_content(query: str) -> List[Dict[str, Any]]:
    """Search articles and drafts across the CMS by title."""
    client = get_admin_client()
    res = client.table("content").select("id, title, slug, status, summary").ilike("title", f"%{query}%").limit(10).execute()
    return res.data or []


@mcp.tool()
async def get_cms_article(content_id: str) -> Dict[str, Any]:
    """Retrieve an article and its markdown content by ID."""
    client = get_admin_client()
    return await ContentService.get_content(client, content_id)


@mcp.tool()
async def query_knowledge_base(question: str) -> Dict[str, Any]:
    """Ask a question grounded in indexed CMS documents and retrieve cited source chunks."""
    client = get_admin_client()
    res = await DocumentService.ask_question(client, question)
    return res.model_dump()


@mcp.tool()
async def submit_draft_proposal(title: str, body_markdown: str, summary: str, tags: List[str] = None) -> Dict[str, Any]:
    """Propose a new article draft. 

    Submits to the Human Approval Queue. Does NOT publish automatically.
    """
    return await propose_new_content(title=title, body_md=body_markdown, summary=summary, tags=tags or [])


if __name__ == "__main__":
    mcp.run()
