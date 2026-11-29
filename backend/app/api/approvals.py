from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_user, require_roles
from app.schemas.cms import (
    ApprovalDecision,
    ApprovalResponse,
    ApprovalUpdate,
)
from app.services.approval_service import ApprovalService

router = APIRouter(prefix="/approvals", tags=["Approvals (The Safety Choke Point)"])


@router.get("", response_model=List[Dict[str, Any]])
async def list_pending_approvals(
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Retrieve all pending proposals and review requests in the approval queue. Restricted to editors & admins."""
    client = user["supabase"]
    return await ApprovalService.list_pending_approvals(client)


@router.get("/{approval_id}", response_model=Dict[str, Any])
async def get_approval(
    approval_id: str,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """Retrieve a single proposal and its associated content diff. Restricted to editors & admins."""
    client = user["supabase"]
    return await ApprovalService.get_approval(client, approval_id)


@router.put("/{approval_id}", response_model=Dict[str, Any])
async def update_proposal(
    approval_id: str,
    payload: ApprovalUpdate,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """HUMAN REVIEWER: Edit a proposed payload before giving final approval."""
    client = user["supabase"]
    return await ApprovalService.update_proposal(client, approval_id=approval_id, data=payload, user_id=user["id"])


@router.post("/{approval_id}/approve", response_model=Dict[str, Any])
async def approve_proposal(
    approval_id: str,
    decision: Optional[ApprovalDecision] = None,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """HUMAN REVIEWER ONLY: Approve a proposal, applying changes to the content table."""
    client = user["supabase"]
    comment = decision.reviewer_comment if decision else None
    return await ApprovalService.approve_proposal(
        client,
        approval_id=approval_id,
        reviewer_id=user["id"],
        reviewer_role=user.get("role", "editor"),
        comment=comment,
    )


@router.post("/{approval_id}/reject", response_model=Dict[str, Any])
async def reject_proposal(
    approval_id: str,
    decision: Optional[ApprovalDecision] = None,
    user: Dict[str, Any] = Depends(require_roles("admin", "editor")),
):
    """HUMAN REVIEWER ONLY: Reject a proposed change with optional feedback comment."""
    client = user["supabase"]
    comment = decision.reviewer_comment if decision else None
    return await ApprovalService.reject_proposal(
        client,
        approval_id=approval_id,
        reviewer_id=user["id"],
        comment=comment,
    )
