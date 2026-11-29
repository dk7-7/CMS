import re
import bleach

ALLOWED_TAGS = [
    "a", "abbr", "acronym", "b", "blockquote", "code", "em", "i", "li", "ol",
    "p", "strong", "ul", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "table",
    "thead", "tbody", "tr", "th", "td", "img", "hr", "br", "span", "div"
]

ALLOWED_ATTRIBUTES = {
    "a": ["href", "title", "target", "rel"],
    "img": ["src", "alt", "title", "width", "height"],
    "*": ["class", "id"],
}

ALLOWED_PROTOCOLS = ["http", "https", "mailto"]


def sanitize_html(dirty_html: str) -> str:
    """Sanitizes user or LLM-provided HTML to protect against XSS and injection attacks."""
    if not dirty_html:
        return ""
    # Strip script and style blocks completely including contents
    stripped = re.sub(r"<(script|style|iframe)[^>]*>.*?</\1>", "", dirty_html, flags=re.DOTALL | re.IGNORECASE)
    return bleach.clean(
        stripped,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        protocols=ALLOWED_PROTOCOLS,
        strip=True,
    )
