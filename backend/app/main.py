import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.exceptions import RequestValidationError
from app.api import agents, approvals, auth, collections, content, dashboard, knowledge, media, pages, public_feed, sites
from app.core.config import get_settings
from app.services.activity_service import ActivityService

logger = logging.getLogger(__name__)
settings = get_settings()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Enforce standard HTTP security headers across all API responses."""
    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize background event bus listeners
    ActivityService.initialize()
    logger.info("AetherCMS event bus and activity service initialized.")
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="WordPress-inspired AI-Native Content Management System with Google ADK Agents & Supabase",
    version="1.0.0",
    lifespan=lifespan,
)

# Security Headers Middleware
app.add_middleware(SecurityHeadersMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers with standard /api/v1 prefix and legacy /api backward-compatibility
for prefix in ("/api/v1", "/api"):
    app.include_router(auth.router, prefix=prefix)
    app.include_router(content.router, prefix=prefix)
    app.include_router(approvals.router, prefix=prefix)
    app.include_router(media.router, prefix=prefix)
    app.include_router(knowledge.router, prefix=prefix)
    app.include_router(agents.router, prefix=prefix)
    app.include_router(dashboard.router, prefix=prefix)
    app.include_router(pages.router, prefix=prefix)
    app.include_router(collections.router, prefix=prefix)
    app.include_router(sites.router, prefix=prefix)

# Exception handlers ensuring appropriate HTTP status codes and CORS headers
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    logger.debug(f"HTTP exception on {request.method} {request.url.path}: {exc.status_code} - {exc.detail}")
    origin = request.headers.get("origin") or "*"
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.warning(f"Validation error on {request.method} {request.url.path}: {exc.errors()}")
    origin = request.headers.get("origin") or "*"
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
        headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled error on {request.method} {request.url.path}: {exc}")
    origin = request.headers.get("origin") or "*"
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred.", "error": str(exc)},
        headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        },
    )

# Public Root Endpoints (llms.txt and sitemap.xml)
app.include_router(public_feed.router)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "env": settings.ENVIRONMENT,
        "models": {
            "fast": settings.GEMINI_MODEL_FAST,
            "pro": settings.GEMINI_MODEL_PRO,
            "embedding": settings.GEMINI_EMBEDDING_MODEL,
            "embedding_dim": settings.EMBEDDING_DIMENSIONS,
        },
    }