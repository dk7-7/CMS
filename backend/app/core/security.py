from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Any, Dict, Optional, Set
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from supabase import Client
import logging

from app.core.config import get_settings
from app.core.supabase import get_admin_client, get_user_client, is_live_supabase_configured

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(auto_error=False)


class RoleName(str, Enum):
    USER = "user"


ROLE_PERMISSIONS: Dict[RoleName, Set[str]] = {
    RoleName.USER: {
        "content:read", "content:create", "content:edit_own", "content:edit_any",
        "content:delete_own", "content:delete_any", "content:approve", "content:publish",
        "category:manage", "media:read", "media:upload", "media:analyze", "media:delete_any",
        "media:delete_own", "knowledge:read", "knowledge:upload", "knowledge:delete",
        "ai:use", "agent:run", "agent:view_all", "audit:read", "users:manage",
    },
}

# Strict 24-hour JWT token lifetime limit (86,400 seconds)
MAX_TOKEN_LIFETIME_SECONDS: int = 86400  # 24 hours


def validate_token_lifetime(payload: dict) -> None:
    """Enforce strict 24-hour validity constraints on decoded JWT claims.
    
    1. 'exp' claim must be present and in the future.
    2. 'exp - iat' (total token lifetime) cannot exceed 24 hours (86,400 seconds).
    3. 'now - iat' (token age) cannot exceed 24 hours (86,400 seconds).
    """
    exp = payload.get("exp")
    if exp is None:
        raise JWTError("Token missing required 'exp' expiration claim")

    now_ts = datetime.now(timezone.utc).timestamp()
    if now_ts > exp:
        raise JWTError("Token has expired")

    iat = payload.get("iat")
    if iat is not None:
        # Check total token validity period does not exceed 24 hours
        token_lifespan = exp - iat
        if token_lifespan > MAX_TOKEN_LIFETIME_SECONDS:
            logger.warning(
                f"JWT rejected: lifespan ({token_lifespan}s) exceeds maximum allowed 24 hours ({MAX_TOKEN_LIFETIME_SECONDS}s)"
            )
            raise JWTError(
                f"Token validity period ({token_lifespan}s) exceeds maximum allowed 24 hours ({MAX_TOKEN_LIFETIME_SECONDS}s)"
            )

        # Check token age since issuance does not exceed 24 hours
        token_age = now_ts - iat
        if token_age > MAX_TOKEN_LIFETIME_SECONDS:
            logger.warning(
                f"JWT rejected: token was issued {token_age}s ago, exceeding 24 hours maximum validity"
            )
            raise JWTError("Token was issued more than 24 hours ago")


def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Issue a signed JWT token valid for exactly 24 hours (maximum 86,400 seconds).
    
    Injects RFC 7519 compliant claims:
      - sub: Subject identifier
      - iat: Issued-at Unix timestamp
      - nbf: Not-before Unix timestamp
      - exp: Expiration Unix timestamp (now + 24 hours)
      - type: "access"
    """
    settings = get_settings()
    to_encode = data.copy()

    now = datetime.now(timezone.utc)
    if expires_delta:
        # Enforce maximum ceiling of 24 hours
        total_seconds = min(int(expires_delta.total_seconds()), MAX_TOKEN_LIFETIME_SECONDS)
        expire = now + timedelta(seconds=total_seconds)
    else:
        # Standard: exactly 24 hours (1,440 minutes / 86,400 seconds)
        expire = now + timedelta(seconds=MAX_TOKEN_LIFETIME_SECONDS)

    to_encode.update({
        "iat": int(now.timestamp()),
        "nbf": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "type": "access",
    })

    secret = (
        settings.SUPABASE_JWT_SECRET
        if (
            settings.SUPABASE_JWT_SECRET
            and settings.SUPABASE_JWT_SECRET != "placeholder-jwt-secret"
            and not settings.SUPABASE_JWT_SECRET.startswith("http")
        )
        else settings.JWT_SECRET_KEY
    )
    return jwt.encode(to_encode, secret, algorithm=settings.JWT_ALGORITHM)


def _decode_jwt(token: str) -> dict:
    """Decode and verify a JWT token with strict 24-hour expiration policy enforcement.
    
    Strategy:
    1. If SUPABASE_JWT_SECRET is a raw secret string → verify with HS256 and validate lifetime.
    2. If it looks like a URL (JWKS) → verify via Supabase auth.getUser() and inspect unverified claims.
    3. Dev-mode fallback → decode with JWT_SECRET_KEY and validate lifetime.
    """
    settings = get_settings()
    jwt_secret = settings.SUPABASE_JWT_SECRET

    # Case 1: Raw JWT secret (not a URL, not a placeholder)
    if (
        jwt_secret
        and jwt_secret != "placeholder-jwt-secret"
        and not jwt_secret.startswith("http")
    ):
        payload = jwt.decode(
            token,
            jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False, "verify_exp": True},
        )
        validate_token_lifetime(payload)
        return payload

    # Case 2: JWKS URL or not configured — verify via Supabase auth.getUser()
    if is_live_supabase_configured():
        try:
            from supabase import create_client
            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
            # auth.get_user validates the token server-side
            user_resp = client.auth.get_user(token)
            if user_resp and user_resp.user:
                # Also inspect token claims to enforce the 24-hour validity boundary
                try:
                    claims = jwt.get_unverified_claims(token)
                    validate_token_lifetime(claims)
                except JWTError:
                    raise
                except Exception as ex:
                    logger.debug(f"Could not inspect unverified claims for Supabase token: {ex}")

                return {
                    "sub": str(user_resp.user.id),
                    "email": user_resp.user.email,
                    "role": user_resp.user.role,
                }
        except JWTError:
            raise
        except Exception as e:
            logger.debug(f"Supabase auth.get_user failed: {e}")
            # Fall through to dev-mode decode

    # Case 3: Dev-mode fallback — decode with legacy JWT_SECRET_KEY
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"verify_aud": False, "verify_exp": True},
    )
    validate_token_lifetime(payload)
    return payload


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    """Authenticates the request by verifying the Supabase JWT.
    
    Returns a dictionary containing user id, email, role, token, and user-scoped Supabase client.
    """
    if not credentials:
        # Dev fallback: when running locally or in development without live Supabase
        if not is_live_supabase_configured() or settings.ENVIRONMENT == "development":
            return {
                "id": "a7edbb2d-3ae0-4c99-986e-6900f049e7b2",
                "email": "dev-admin@aether.local",
                "role": RoleName.USER.value,
                "token": "dev-mock-token",
                "supabase": get_admin_client(),
            }
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    try:
        payload = _decode_jwt(token)
    except JWTError as e:
        if not is_live_supabase_configured() or settings.ENVIRONMENT == "development":
            return {
                "id": "a7edbb2d-3ae0-4c99-986e-6900f049e7b2",
                "email": "dev-admin@aether.local",
                "role": RoleName.USER.value,
                "token": token,
                "supabase": get_admin_client(),
            }
        logger.warning(f"JWT verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        if not is_live_supabase_configured() or settings.ENVIRONMENT == "development":
            return {
                "id": "a7edbb2d-3ae0-4c99-986e-6900f049e7b2",
                "email": "dev-admin@aether.local",
                "role": RoleName.USER.value,
                "token": token,
                "supabase": get_admin_client(),
            }
        logger.warning(f"Auth error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication failed",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    email = payload.get("email")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed token claims",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Build user-scoped Supabase client
    user_client = get_user_client(token)

    # Retrieve role: use explicit token claim if present, otherwise default to "user"
    raw_role = payload.get("role")
    if not raw_role or raw_role in ("authenticated", "user"):
        role = RoleName.USER.value
    else:
        role = raw_role

    return {
        "id": user_id,
        "email": email or "",
        "role": role,
        "token": token,
        "supabase": user_client,
    }


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[Dict[str, Any]]:
    """Optionally authenticates the request. Returns None if no or invalid bearer token."""
    if not credentials:
        return None
    try:
        return await get_current_user(credentials)
    except HTTPException:
        return None


def require_roles(*allowed_roles: str):
    """Route dependency ensuring current user is authenticated.
    Unified user model: any authenticated user has full access to the CMS.
    """
    async def role_checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        return user
    return role_checker
