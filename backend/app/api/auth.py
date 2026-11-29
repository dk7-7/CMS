import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app.core.config import get_settings
from app.core.events import event_bus
from app.core.security import (
    MAX_TOKEN_LIFETIME_SECONDS,
    ROLE_PERMISSIONS,
    RoleName,
    create_access_token,
    get_current_user,
)
from app.core.supabase import get_admin_client, is_live_supabase_configured
from app.schemas.cms import TokenResponse, UserLoginRequest, UserRegisterRequest

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Authentication & User Management"])


@router.post("/login", response_model=TokenResponse)
async def login_user(payload: UserLoginRequest):
    """Authenticate user credentials and issue a 24-hour signed JWT access token.
    
    The returned JWT contains standard claims:
      - sub: user ID
      - iat: issued-at timestamp (UTC)
      - nbf: not-before timestamp (UTC)
      - exp: expiration timestamp (now + 24 hours / 86,400s)
      - role: user role (admin, editor, author, viewer)
    """
    email = payload.email.lower().strip()
    password = payload.password
    settings = get_settings()

    user_id = None
    user_role = RoleName.USER.value
    full_name = email.split("@")[0]

    # Attempt Live Supabase Authentication if configured
    if is_live_supabase_configured():
        try:
            from supabase import create_client
            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
            auth_res = client.auth.sign_in_with_password({
                "email": email,
                "password": password,
            })
            if auth_res and auth_res.user:
                user_id = str(auth_res.user.id)
                full_name = (auth_res.user.user_metadata or {}).get("full_name", full_name)
                # Retrieve role from profiles
                admin_client = get_admin_client()
                profile_res = admin_client.table("profiles").select("role, full_name").eq("id", user_id).execute()
                if profile_res.data and profile_res.data[0].get("role"):
                    user_role = profile_res.data[0].get("role")
                    full_name = profile_res.data[0].get("full_name") or full_name
        except Exception as e:
            logger.warning("Supabase authentication failed for %s: %s", email, e)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

    # Local / Mock fallback authentication (Development environment only)
    if not user_id:
        if settings.ENVIRONMENT != "development":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication service is not configured for non-development environment",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if not password or len(password.strip()) < 8:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password must be at least 8 characters in length",
                headers={"WWW-Authenticate": "Bearer"},
            )

        admin_client = get_admin_client()
        res = admin_client.table("profiles").select("*").eq("email", email).execute()
        if res.data and len(res.data) > 0:
            user_data = res.data[0]
            user_id = str(user_data["id"])
            user_role = RoleName.USER.value
            full_name = user_data.get("full_name", full_name)
        else:
            # Fallback for dev / local testing
            logger.warning("Dev-mode fallback authentication issued for unindexed account: %s", email)
            user_id = str(uuid.uuid4())
            user_role = RoleName.USER.value

    # Generate 24-hour JWT token
    now = datetime.now(timezone.utc)
    expires_at = int(now.timestamp()) + MAX_TOKEN_LIFETIME_SECONDS

    token = create_access_token(
        data={
            "sub": user_id,
            "email": email,
            "role": user_role,
            "full_name": full_name,
        }
    )

    logger.info("Issued 24-hour access token for user %s (%s)", email, user_role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": MAX_TOKEN_LIFETIME_SECONDS,
        "expires_at": expires_at,
        "user": {
            "id": user_id,
            "email": email,
            "role": user_role,
            "full_name": full_name,
        },
    }


@router.post("/token", response_model=TokenResponse)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    """OAuth2 compatible token endpoint issuing 24-hour JWT tokens."""
    return await login_user(
        UserLoginRequest(email=form_data.username, password=form_data.password)
    )


@router.get("/me", response_model=Dict[str, Any])
async def get_current_user_profile(user: Dict[str, Any] = Depends(get_current_user)):
    """Return the profile, role, and permissions of the currently authenticated user."""
    user_role = RoleName.USER.value
    permissions = sorted(list(ROLE_PERMISSIONS.get(RoleName.USER, set())))
    return {
        "id": user["id"],
        "email": user["email"],
        "role": user_role,
        "permissions": permissions,
    }


@router.post("/register", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
async def register_user(payload: UserRegisterRequest):
    """Register a new CMS user with automatic profile initialization and confirmed email."""
    admin_client = get_admin_client()

    role = RoleName.USER.value
    email = payload.email.lower().strip()
    full_name = payload.full_name or email.split("@")[0]

    try:
        # Create Auth user in Supabase
        user_resp = admin_client.auth.admin.create_user({
            "email": email,
            "password": payload.password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": full_name,
                "role": role,
            },
        })

        if not user_resp or not user_resp.user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to create user account",
            )

        user_id = str(user_resp.user.id)

        # Upsert profile in public.profiles
        profile_data = {
            "id": user_id,
            "email": email,
            "full_name": full_name,
            "role": role,
        }
        admin_client.table("profiles").upsert(profile_data, on_conflict="id").execute()

        await event_bus.emit(
            "auth.registered",
            actor=email,
            entity="profile",
            entity_id=user_id,
            metadata={"role": role, "full_name": full_name, "action": "user.registered"},
        )

        logger.info("Successfully registered user %s with role %s", email, role)
        return {
            "id": user_id,
            "email": email,
            "full_name": full_name,
            "role": role,
            "message": "Account registered successfully. You can now sign in.",
        }

    except HTTPException:
        raise
    except Exception as e:
        err_msg = str(e)
        logger.error("User registration error: %s", err_msg)
        if "already registered" in err_msg or "unique" in err_msg or "23505" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists",
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {err_msg}",
        )
