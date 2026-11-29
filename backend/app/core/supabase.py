from typing import Optional
import logging
from supabase import create_client, Client
from app.core.config import get_settings
from app.core.mock_db import MockSupabaseClient

logger = logging.getLogger(__name__)
settings = get_settings()

_mock_singleton = MockSupabaseClient()


def is_live_supabase_configured() -> bool:
    return (
        bool(settings.SUPABASE_URL)
        and "placeholder" not in settings.SUPABASE_URL
        and bool(settings.SUPABASE_ANON_KEY)
        and "placeholder" not in settings.SUPABASE_ANON_KEY
    )


def get_admin_client() -> Client:
    """Service-role client. Falls back seamlessly to local mock client if cloud URL is unconfigured."""
    if is_live_supabase_configured():
        return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
    return _mock_singleton


def get_user_client(token: Optional[str] = None) -> Client:
    """User-scoped Supabase client. Falls back seamlessly to local mock client if cloud URL is unconfigured."""
    if is_live_supabase_configured():
        client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
        if token:
            client.postgrest.auth(token)
        return client
    return _mock_singleton
