from datetime import datetime, timezone
from typing import Any, Dict
from fastapi import APIRouter, Response

from app.core.config import get_settings
from app.core.supabase import get_admin_client

router = APIRouter(tags=["Public Syndication (SEO & LLMs)"])
settings = get_settings()


@router.get("/llms.txt")
async def get_llms_txt():
    """Generates llms.txt index of published articles for LLM web crawlers."""
    admin_client = get_admin_client()
    res = (
        admin_client.table("content")
        .select("id, title, slug, summary, published_at")
        .eq("status", "published")
        .order("published_at", desc=True)
        .limit(100)
        .execute()
    )
    articles = res.data or []

    lines = [
        f"# {settings.APP_NAME}",
        "",
        "> AI-Native Content Management System with Google ADK Agents & WordPress Architecture",
        "",
        "## Published Content",
        "",
    ]

    for a in articles:
        title = a.get("title", "Untitled")
        slug = a.get("slug", a["id"])
        summary = a.get("summary") or "Full article available in raw Markdown."
        url = f"/api/v1/content/slug/{slug}?format=md"
        lines.append(f"- [{title}]({url}): {summary}")

    lines.append("")
    lines.append("## System Capabilities")
    lines.append("- Raw Markdown syndication: append `?format=md` or pass `Accept: text/markdown` header")
    lines.append("- Grounded Knowledge Base: RAG over verified documentation")
    lines.append("- Human-in-the-Loop: all agent drafts are reviewed before publication")

    return Response(content="\n".join(lines), media_type="text/plain; charset=utf-8")


@router.get("/sitemap.xml")
async def get_sitemap():
    """Generates standard search engine XML sitemap of all published content."""
    admin_client = get_admin_client()
    res = (
        admin_client.table("content")
        .select("id, slug, updated_at, published_at")
        .eq("status", "published")
        .order("published_at", desc=True)
        .execute()
    )
    articles = res.data or []

    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]

    now_iso = datetime.now(timezone.utc).date().isoformat()
    # Root URL
    xml_lines.append("  <url>")
    xml_lines.append("    <loc>http://127.0.0.1:5173/</loc>")
    xml_lines.append(f"    <lastmod>{now_iso}</lastmod>")
    xml_lines.append("    <changefreq>daily</changefreq>")
    xml_lines.append("    <priority>1.0</priority>")
    xml_lines.append("  </url>")

    for a in articles:
        slug = a.get("slug", a["id"])
        lastmod = (a.get("updated_at") or a.get("published_at") or now_iso)[:10]
        xml_lines.append("  <url>")
        xml_lines.append(f"    <loc>http://127.0.0.1:8000/api/v1/content/slug/{slug}?format=md</loc>")
        xml_lines.append(f"    <lastmod>{lastmod}</lastmod>")
        xml_lines.append("    <changefreq>weekly</changefreq>")
        xml_lines.append("    <priority>0.8</priority>")
        xml_lines.append("  </url>")

    xml_lines.append("</urlset>")
    return Response(content="\n".join(xml_lines), media_type="application/xml; charset=utf-8")
