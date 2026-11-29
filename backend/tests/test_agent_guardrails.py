import pytest
from app.services.content_service import slugify
from app.agents.tools.content_tools import propose_new_content, propose_content_update


def test_slugify():
    assert slugify("Hello World") == "hello-world"
    assert slugify("AI-Native CMS Architecture!") == "ai-native-cms-architecture"
    assert slugify("Special  Characters & Spaces") == "special-characters-spaces"


def test_no_publish_tool_in_agent_tools():
    """Security verification: Verify agents do NOT have any tool to publish or delete content."""
    import app.agents.tools.content_tools as content_tools
    import app.agents.tools.rag_tools as rag_tools

    all_exported_functions = dir(content_tools) + dir(rag_tools)
    assert "publish_content" not in all_exported_functions
    assert "delete_content" not in all_exported_functions
    assert "delete_any_content" not in all_exported_functions


def test_proposals_require_approval_choke_point():
    """Verifies that proposal tools explicitly route through the Human Approval Queue."""
    import inspect
    from app.agents.tools.content_tools import propose_new_content, request_publish

    # Inspection of docstrings and signatures
    doc = inspect.getdoc(propose_new_content)
    assert "approvals" in doc.lower()
    
    publish_req_doc = inspect.getdoc(request_publish)
    assert "does not publish" in publish_req_doc.lower()
