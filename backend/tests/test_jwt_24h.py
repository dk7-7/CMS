"""Tests for strict 24-hour JWT token lifetime and lifecycle enforcement."""
from datetime import datetime, timedelta, timezone
import pytest
from jose import JWTError, jwt
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.security import (
    MAX_TOKEN_LIFETIME_SECONDS,
    create_access_token,
    _decode_jwt,
    validate_token_lifetime,
)
from app.main import app


@pytest.fixture
def client():
    return TestClient(app)


def test_default_token_creation_exact_24_hours():
    """Verify newly issued token has an exact 24-hour lifetime (86,400 seconds)."""
    settings = get_settings()
    data = {"sub": "user-uuid-1234", "email": "test@example.com", "role": "user"}
    
    token = create_access_token(data)
    assert isinstance(token, str)

    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"verify_aud": False},
    )

    assert payload["sub"] == "user-uuid-1234"
    assert payload["email"] == "test@example.com"
    assert payload["role"] == "user"
    assert payload["type"] == "access"

    # Verify iat and exp timestamps
    iat = payload["iat"]
    exp = payload["exp"]
    lifespan = exp - iat

    assert lifespan == MAX_TOKEN_LIFETIME_SECONDS, f"Expected 86400s (24h), got {lifespan}s"
    assert lifespan == 24 * 3600


def test_token_lifetime_clamped_to_24_hours_ceiling():
    """Verify that requesting a longer duration (e.g. 7 days) is capped at 24 hours."""
    settings = get_settings()
    data = {"sub": "user-uuid-5678"}

    # Attempt to issue a 7-day token
    token = create_access_token(data, expires_delta=timedelta(days=7))
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"verify_aud": False},
    )

    lifespan = payload["exp"] - payload["iat"]
    assert lifespan == MAX_TOKEN_LIFETIME_SECONDS, "Lifespan must be capped at 24 hours"


def test_token_lifetime_shorter_delta_allowed():
    """Verify that a shorter duration (e.g. 2 hours) is respected if requested."""
    settings = get_settings()
    data = {"sub": "user-uuid-short"}

    token = create_access_token(data, expires_delta=timedelta(hours=2))
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"verify_aud": False},
    )

    lifespan = payload["exp"] - payload["iat"]
    assert lifespan == 7200, "Lifespan should be 7200s (2 hours)"


def test_decode_jwt_succeeds_for_valid_24h_token():
    """Verify valid token is successfully verified and decoded."""
    data = {"sub": "user-valid", "email": "valid@example.com", "role": "user"}
    token = create_access_token(data)

    decoded = _decode_jwt(token)
    assert decoded["sub"] == "user-valid"
    assert decoded["email"] == "valid@example.com"
    assert decoded["role"] == "user"


def test_decode_jwt_rejects_expired_token():
    """Verify that an expired token raises JWTError."""
    settings = get_settings()
    past_time = int(datetime.now(timezone.utc).timestamp()) - 3600
    expired_payload = {
        "sub": "user-expired",
        "iat": past_time - 86400,
        "exp": past_time,
        "type": "access",
    }
    expired_token = jwt.encode(
        expired_payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )

    with pytest.raises(JWTError):
        _decode_jwt(expired_token)


def test_token_missing_exp_rejected():
    """Verify that tokens missing the 'exp' claim are rejected."""
    payload_no_exp = {"sub": "no-exp-user", "iat": int(datetime.now(timezone.utc).timestamp())}
    with pytest.raises(JWTError, match="Token missing required 'exp' expiration claim"):
        validate_token_lifetime(payload_no_exp)


def test_token_exceeding_24h_lifespan_rejected():
    """Verify tokens with declared lifespan > 24 hours are rejected by policy."""
    now = int(datetime.now(timezone.utc).timestamp())
    # 48 hours lifespan
    payload_excess = {
        "sub": "excess-user",
        "iat": now,
        "exp": now + 48 * 3600,
    }
    with pytest.raises(JWTError, match="exceeds maximum allowed 24 hours"):
        validate_token_lifetime(payload_excess)


def test_token_issued_more_than_24h_ago_rejected():
    """Verify tokens issued over 24 hours ago are rejected even if exp is artificially high."""
    now = int(datetime.now(timezone.utc).timestamp())
    # Issued 25 hours ago
    payload_stale = {
        "sub": "stale-user",
        "iat": now - 25 * 3600,
        "exp": now + 3600,  # artificial exp
    }
    with pytest.raises(JWTError):
        validate_token_lifetime(payload_stale)


def test_api_auth_login_returns_24h_token(client, monkeypatch):
    """Verify /api/v1/auth/login endpoint issues a 24-hour token."""
    # Mock live supabase check to test local auth token generation deterministically
    monkeypatch.setattr("app.api.auth.is_live_supabase_configured", lambda: False)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "architect@example.com", "password": "SecurePassword123!"},
    )
    assert response.status_code == 200, response.text
    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 86400  # Exactly 24 hours
    assert "expires_at" in data

    # Verify token payload
    decoded = _decode_jwt(data["access_token"])
    assert decoded["email"] == "architect@example.com"
    assert decoded["exp"] - decoded["iat"] == 86400
