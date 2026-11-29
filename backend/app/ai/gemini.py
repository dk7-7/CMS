import json
import logging
import math
from typing import Any, Dict, List, Optional
from google import genai
from google.genai import types

from app.core.config import get_settings
from app.schemas.cms import ArticleDraft, ImageAnalysis, RagAnswerResponse

logger = logging.getLogger(__name__)
settings = get_settings()


def get_genai_client() -> Optional[genai.Client]:
    if not settings.GEMINI_API_KEY:
        logger.warning("GEMINI_API_KEY is not configured")
        return None
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def normalize_l2(vector: List[float]) -> List[float]:
    """Applies L2 normalization to ensure unit length for truncated 768-dim embeddings."""
    norm = math.sqrt(sum(x * x for x in vector))
    if norm == 0.0:
        return vector
    return [round(x / norm, 8) for x in vector]


async def get_embedding(text: str) -> Optional[List[float]]:
    """Generates an L2-normalized 768-dimensional text embedding using Gemini."""
    client = get_genai_client()
    if not client:
        return None
    try:
        response = client.models.embed_content(
            model=settings.GEMINI_EMBEDDING_MODEL,
            contents=text,
            config=types.EmbedContentConfig(output_dimensionality=settings.EMBEDDING_DIMENSIONS),
        )
        raw_values = response.embeddings[0].values
        return normalize_l2(raw_values)
    except Exception as e:
        logger.error("Gemini embedding error: %s", e)
        return None


async def generate_article_draft(prompt: str, context: Optional[str] = None) -> ArticleDraft:
    """Generates an ArticleDraft structured output using Gemini."""
    client = get_genai_client()
    if not client:
        return ArticleDraft(
            title="Generated Draft",
            summary="Placeholder summary (API key missing)",
            outline=["Introduction", "Key Points", "Conclusion"],
            body_md=f"# Generated Article\n\nBased on prompt: {prompt}",
            tags=["AI", "Draft"],
            category_slug="technology"
        )
    try:
        sys_instruction = (
            "You are an expert AI editorial assistant for an enterprise CMS. "
            "Generate well-structured articles with headings, outlines, summaries, and tags in valid JSON matching ArticleDraft schema."
        )
        full_prompt = f"Prompt: {prompt}"
        if context:
            full_prompt += f"\n\nContext:\n{context}"

        response = client.models.generate_content(
            model=settings.GEMINI_MODEL_FAST,
            contents=full_prompt,
            config=types.GenerateContentConfig(
                system_instruction=sys_instruction,
                response_mime_type="application/json",
                response_schema=ArticleDraft,
                temperature=0.7,
            )
        )
        data = json.loads(response.text)
        return ArticleDraft(**data)
    except Exception as e:
        logger.error("Gemini article generation error: %s", e)
        return ArticleDraft(
            title="Generated Article",
            summary="Auto-generated draft",
            outline=["Section 1", "Section 2"],
            body_md=f"# {prompt}\n\nDraft content generated automatically.",
            tags=["General"],
            category_slug="technology"
        )


async def analyze_image(image_bytes: bytes, mime_type: str) -> ImageAnalysis:
    """Analyzes an image using Gemini Vision and returns structured ImageAnalysis."""
    client = get_genai_client()
    if not client:
        return ImageAnalysis(
            description="Sample image description (API key not configured)",
            objects=["preview"],
            category="Media",
            keywords=["image", "sample"]
        )
    try:
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL_FAST,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                "Analyze this image in detail. Extract visual description, detected objects, primary category, and SEO keywords."
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ImageAnalysis,
            )
        )
        data = json.loads(response.text)
        return ImageAnalysis(**data)
    except Exception as e:
        logger.error("Gemini image analysis error: %s", e)
        return ImageAnalysis(
            description="Uploaded visual media asset",
            objects=[],
            category="General",
            keywords=["upload", "image"]
        )