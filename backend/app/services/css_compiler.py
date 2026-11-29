"""Server-side Static CSS Compiler for Visual Page Builder.
Parses component AST style properties, enforces security allowlists,
compiles scoped CSS rules with responsive media queries, and generates SHA-256 integrity hashes.
"""

import hashlib
import re
from typing import Any, Dict, List, Optional, Set, Tuple


# Strict property allowlist (kebab-case)
ALLOWED_CSS_PROPERTIES: Set[str] = {
    # Layout & Flexbox / Grid
    "display",
    "flex-direction",
    "justify-content",
    "align-items",
    "flex-wrap",
    "flex-grow",
    "flex-shrink",
    "gap",
    "grid-template-columns",
    "grid-template-rows",
    # Box model & Dimensions
    "width",
    "min-width",
    "max-width",
    "height",
    "min-height",
    "max-height",
    "margin",
    "margin-top",
    "margin-bottom",
    "margin-left",
    "margin-right",
    "padding",
    "padding-top",
    "padding-bottom",
    "padding-left",
    "padding-right",
    # Typography
    "font-size",
    "font-weight",
    "font-family",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "color",
    "text-decoration",
    "text-transform",
    # Visual decoration
    "background-color",
    "background-image",
    "background-size",
    "background-position",
    "background-repeat",
    "border-radius",
    "border-width",
    "border-style",
    "border-color",
    "border",
    "box-shadow",
    "opacity",
    "overflow",
    "overflow-x",
    "overflow-y",
    # Positioning
    "position",
    "top",
    "right",
    "bottom",
    "left",
    "z-index",
    # Effects & Interactions
    "cursor",
    "transition",
    "transform",
}

# Dangerous substring patterns rejected across all CSS values
DANGEROUS_CSS_PATTERNS = [
    re.compile(r"@import", re.IGNORECASE),
    re.compile(r"expression\s*\(", re.IGNORECASE),
    re.compile(r"javascript\s*:", re.IGNORECASE),
    re.compile(r"vbscript\s*:", re.IGNORECASE),
    re.compile(r"behavior\s*:", re.IGNORECASE),
    re.compile(r"-moz-binding", re.IGNORECASE),
    re.compile(r"<\/style>", re.IGNORECASE),
]

_CAMEL_TO_KEBAB_RE = re.compile(r"(?<!^)(?=[A-Z])")


def camel_to_kebab(prop_name: str) -> str:
    """Convert camelCase property name to kebab-case."""
    return _CAMEL_TO_KEBAB_RE.sub("-", prop_name).lower()


def sanitize_css_value(value: Any) -> Optional[str]:
    """Validates and sanitizes a CSS property value. Rejects dangerous code injection."""
    if value is None:
        return None
    val_str = str(value).strip()
    if not val_str:
        return None

    # Check for forbidden dangerous tokens
    for pattern in DANGEROUS_CSS_PATTERNS:
        if pattern.search(val_str):
            raise ValueError(f"Disallowed dangerous token detected in CSS property value: '{val_str}'")

    # If value contains url(...), validate that it's safe (relative or standard http/https/media bucket)
    url_matches = re.findall(r"url\s*\((.*?)\)", val_str, re.IGNORECASE)
    for target in url_matches:
        target_clean = target.strip("'\" \t\r\n")
        lower_target = target_clean.lower()
        if lower_target.startswith(("javascript:", "data:", "vbscript:", "file:", "blob:")):
            raise ValueError(f"Unsafe URL scheme in CSS value: '{target_clean}'")
        # Ensure it has a valid web origin or relative path
        if not (
            lower_target.startswith(("http://", "https://", "/", "./", "../"))
            or lower_target.startswith("var(")
        ):
            raise ValueError(f"Disallowed unwhitelisted URL target in CSS value: '{target_clean}'")

    # Prevent breaking out of CSS declarations with closing curly braces
    if "}" in val_str or "{" in val_str:
        raise ValueError(f"Invalid character in CSS value: '{val_str}'")

    return val_str


def _extract_dict_styles(style_obj: Any) -> Dict[str, Any]:
    if not style_obj:
        return {}
    if hasattr(style_obj, "model_dump"):
        return style_obj.model_dump(exclude_unset=True, exclude_none=True)
    if isinstance(style_obj, dict):
        return {k: v for k, v in style_obj.items() if v is not None}
    return {}


def format_declaration_block(style_dict: Dict[str, Any]) -> str:
    """Formats an AST style dictionary into valid CSS property declarations."""
    declarations: List[str] = []
    for prop, raw_val in sorted(style_dict.items()):
        if prop in ("customCss",):
            continue
        kebab_prop = camel_to_kebab(prop)
        if kebab_prop not in ALLOWED_CSS_PROPERTIES:
            continue
        clean_val = sanitize_css_value(raw_val)
        if clean_val:
            declarations.append(f"{kebab_prop}: {clean_val};")
    return " ".join(declarations)


def _collect_node_rules(
    node: Any,
    desktop_rules: List[str],
    tablet_rules: List[str],
    mobile_rules: List[str],
) -> None:
    """Recursively traverses the component node tree to extract scoped CSS rules."""
    node_id = getattr(node, "id", None) or (node.get("id") if isinstance(node, dict) else None)
    if not node_id:
        return

    # Sanitize node id for CSS class usage (alphanumeric and hyphens only)
    safe_id = re.sub(r"[^a-zA-Z0-9_\-]", "", str(node_id))
    selector = f".aether-node-{safe_id}"

    styles = getattr(node, "styles", None) or (node.get("styles") if isinstance(node, dict) else None)
    if styles:
        desktop_data = _extract_dict_styles(getattr(styles, "desktop", None) or (styles.get("desktop") if isinstance(styles, dict) else None))
        tablet_data = _extract_dict_styles(getattr(styles, "tablet", None) or (styles.get("tablet") if isinstance(styles, dict) else None))
        mobile_data = _extract_dict_styles(getattr(styles, "mobile", None) or (styles.get("mobile") if isinstance(styles, dict) else None))

        d_block = format_declaration_block(desktop_data)
        if d_block:
            desktop_rules.append(f"{selector} {{ {d_block} }}")

        t_block = format_declaration_block(tablet_data)
        if t_block:
            tablet_rules.append(f"  {selector} {{ {t_block} }}")

        m_block = format_declaration_block(mobile_data)
        if m_block:
            mobile_rules.append(f"  {selector} {{ {m_block} }}")

    # Recurse children
    children = getattr(node, "children", None) or (node.get("children") if isinstance(node, dict) else None)
    if children and isinstance(children, list):
        for child in children:
            _collect_node_rules(child, desktop_rules, tablet_rules, mobile_rules)


def compile_and_validate_css(tree_or_root: Any) -> Tuple[str, str]:
    """
    Compiles an AST page JSON tree into a production scoped CSS stylesheet.
    Enforces property allowlists and media query breakpoints.

    Returns:
        (compiled_css: str, css_hash: str)
    """
    root = tree_or_root
    if hasattr(tree_or_root, "root"):
        root = tree_or_root.root
    elif isinstance(tree_or_root, dict) and "root" in tree_or_root:
        root = tree_or_root["root"]

    desktop_rules: List[str] = []
    tablet_rules: List[str] = []
    mobile_rules: List[str] = []

    if root:
        _collect_node_rules(root, desktop_rules, tablet_rules, mobile_rules)

    blocks: List[str] = []

    # 1. Base desktop styles
    if desktop_rules:
        blocks.append("/* AetherCMS Visual Page Styles - Desktop */\n" + "\n".join(desktop_rules))

    # 2. Tablet breakpoint styles
    if tablet_rules:
        blocks.append(
            "/* AetherCMS Visual Page Styles - Tablet (max-width: 1024px) */\n"
            "@media (max-width: 1024px) {\n"
            + "\n".join(tablet_rules)
            + "\n}"
        )

    # 3. Mobile breakpoint styles
    if mobile_rules:
        blocks.append(
            "/* AetherCMS Visual Page Styles - Mobile (max-width: 640px) */\n"
            "@media (max-width: 640px) {\n"
            + "\n".join(mobile_rules)
            + "\n}"
        )

    compiled_css = "\n\n".join(blocks).strip()
    css_hash = hashlib.sha256(compiled_css.encode("utf-8")).hexdigest()

    return compiled_css, css_hash


def compile_theme_tokens(theme_data: Optional[Dict[str, Any]]) -> Tuple[str, str]:
    """
    Compiles Layer 1 Site Theme Tokens into CSS custom properties.
    Applied at :root and .ae-site-theme.

    Returns:
        (theme_css: str, theme_css_hash: str)
    """
    if not theme_data or not isinstance(theme_data, dict):
        theme_data = {}

    declarations: List[str] = []

    # 1. Colors
    colors = theme_data.get("colors") or {}
    if isinstance(colors, dict):
        for key, val in sorted(colors.items()):
            clean_k = re.sub(r"[^a-zA-Z0-9_\-]", "", camel_to_kebab(key))
            clean_v = sanitize_css_value(str(val))
            if clean_k and clean_v:
                declarations.append(f"  --ae-color-{clean_k}: {clean_v};")

    # 2. Fonts
    fonts = theme_data.get("fonts") or {}
    if isinstance(fonts, dict):
        for key, val in sorted(fonts.items()):
            clean_k = re.sub(r"[^a-zA-Z0-9_\-]", "", camel_to_kebab(key))
            clean_v = sanitize_css_value(str(val))
            if clean_k and clean_v:
                declarations.append(f"  --ae-font-{clean_k}: {clean_v};")

    # 3. Spacing
    spacing = theme_data.get("spacing") or {}
    if isinstance(spacing, dict):
        for key, val in sorted(spacing.items()):
            clean_k = re.sub(r"[^a-zA-Z0-9_\-]", "", camel_to_kebab(key))
            clean_v = sanitize_css_value(str(val))
            if clean_k and clean_v:
                declarations.append(f"  --ae-spacing-{clean_k}: {clean_v};")

    # 4. Radii
    radii = theme_data.get("radii") or {}
    if isinstance(radii, dict):
        for key, val in sorted(radii.items()):
            clean_k = re.sub(r"[^a-zA-Z0-9_\-]", "", camel_to_kebab(key))
            clean_v = sanitize_css_value(str(val))
            if clean_k and clean_v:
                declarations.append(f"  --ae-radius-{clean_k}: {clean_v};")

    if not declarations:
        # Fallback default theme variables
        declarations = [
            "  --ae-color-primary: #0b6bcb;",
            "  --ae-color-primary-hover: #0a3d73;",
            "  --ae-color-bg: #ffffff;",
            "  --ae-color-surface: #f4f9ff;",
            "  --ae-color-text: #111827;",
            "  --ae-color-text-muted: #64748b;",
            "  --ae-color-border: #e2e8f0;",
            "  --ae-font-heading: Inter, sans-serif;",
            "  --ae-font-body: system-ui, -apple-system, sans-serif;",
            "  --ae-spacing-unit: 8px;",
            "  --ae-container-max: 1200px;",
            "  --ae-radius-sm: 4px;",
            "  --ae-radius-md: 8px;",
            "  --ae-radius-lg: 12px;",
        ]

    theme_css = ":root, .ae-site-theme {\n" + "\n".join(declarations) + "\n}"
    theme_hash = hashlib.sha256(theme_css.encode("utf-8")).hexdigest()
    return theme_css, theme_hash


def compile_scoped_stylesheet(
    scope_type: str,
    scope_id: str,
    tree_or_root: Any
) -> Tuple[str, str]:
    """
    Compiles a component AST tree strictly scoped under .ae-{scope_type}-{scope_id}.
    Guarantees zero CSS leakage across site blocks and pages.

    Returns:
        (scoped_css: str, css_hash: str)
    """
    safe_scope_id = re.sub(r"[^a-zA-Z0-9_\-]", "", str(scope_id))
    scope_prefix = f".ae-{scope_type}-{safe_scope_id}"

    root = tree_or_root
    if hasattr(tree_or_root, "root"):
        root = tree_or_root.root
    elif isinstance(tree_or_root, dict) and "root" in tree_or_root:
        root = tree_or_root["root"]

    desktop_rules: List[str] = []
    tablet_rules: List[str] = []
    mobile_rules: List[str] = []

    def _collect_scoped_node_rules(node: Any):
        node_id = getattr(node, "id", None) or (node.get("id") if isinstance(node, dict) else None)
        if not node_id:
            return

        safe_id = re.sub(r"[^a-zA-Z0-9_\-]", "", str(node_id))
        selector = f"{scope_prefix} .aether-node-{safe_id}"

        styles = getattr(node, "styles", None) or (node.get("styles") if isinstance(node, dict) else None)
        if styles:
            desktop_data = _extract_dict_styles(getattr(styles, "desktop", None) or (styles.get("desktop") if isinstance(styles, dict) else None))
            tablet_data = _extract_dict_styles(getattr(styles, "tablet", None) or (styles.get("tablet") if isinstance(styles, dict) else None))
            mobile_data = _extract_dict_styles(getattr(styles, "mobile", None) or (styles.get("mobile") if isinstance(styles, dict) else None))

            d_block = format_declaration_block(desktop_data)
            if d_block:
                desktop_rules.append(f"{selector} {{ {d_block} }}")

            t_block = format_declaration_block(tablet_data)
            if t_block:
                tablet_rules.append(f"  {selector} {{ {t_block} }}")

            m_block = format_declaration_block(mobile_data)
            if m_block:
                mobile_rules.append(f"  {selector} {{ {m_block} }}")

        children = getattr(node, "children", None) or (node.get("children") if isinstance(node, dict) else None)
        if children and isinstance(children, list):
            for child in children:
                _collect_scoped_node_rules(child)

    if root:
        _collect_scoped_node_rules(root)

    blocks: List[str] = []
    header_label = f"/* AetherCMS {scope_type.capitalize()} Styles ({scope_prefix}) */"
    blocks.append(header_label)

    if desktop_rules:
        blocks.append("\n".join(desktop_rules))

    if tablet_rules:
        blocks.append("@media (max-width: 1024px) {\n" + "\n".join(tablet_rules) + "\n}")

    if mobile_rules:
        blocks.append("@media (max-width: 640px) {\n" + "\n".join(mobile_rules) + "\n}")

    compiled_css = "\n\n".join(blocks).strip()
    css_hash = hashlib.sha256(compiled_css.encode("utf-8")).hexdigest()

    return compiled_css, css_hash

