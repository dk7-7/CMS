"""Unit tests for Server-Side CSS Compiler and Security Allowlist."""

import pytest
from app.schemas.pages import (
    ComponentNodeSchema,
    PageJSONTreeSchema,
    PageMetaSchema,
    ResponsiveStylesSchema,
    StylePropertiesSchema,
)
from app.services.css_compiler import (
    ALLOWED_CSS_PROPERTIES,
    camel_to_kebab,
    compile_and_validate_css,
    sanitize_css_value,
)


def test_camel_to_kebab_conversion():
    assert camel_to_kebab("backgroundColor") == "background-color"
    assert camel_to_kebab("fontSize") == "font-size"
    assert camel_to_kebab("justifyContent") == "justify-content"
    assert camel_to_kebab("gridTemplateColumns") == "grid-template-columns"


def test_allowed_css_properties_membership():
    assert "display" in ALLOWED_CSS_PROPERTIES
    assert "background-color" in ALLOWED_CSS_PROPERTIES
    assert "color" in ALLOWED_CSS_PROPERTIES
    assert "font-size" in ALLOWED_CSS_PROPERTIES
    assert "margin-top" in ALLOWED_CSS_PROPERTIES
    assert "padding-left" in ALLOWED_CSS_PROPERTIES


def test_sanitize_css_value_valid():
    assert sanitize_css_value("16px") == "16px"
    assert sanitize_css_value("rgba(10, 61, 115, 0.9)") == "rgba(10, 61, 115, 0.9)"
    assert sanitize_css_value("url(/uploads/hero.png)") == "url(/uploads/hero.png)"
    assert sanitize_css_value("url('https://cdn.example.com/image.jpg')") == "url('https://cdn.example.com/image.jpg')"


@pytest.mark.parametrize("dangerous_input", [
    "@import url('https://evil.com/style.css')",
    "expression(alert('XSS'))",
    "javascript:alert(1)",
    "url(javascript:alert(document.cookie))",
    "url(data:text/html;base64,PHNjcmlwdD4=)",
    "behavior: url(xss.htc)",
    "-moz-binding: url('http://evil.com/xss.xml#xss')",
    "red; } body { background: black;",
])
def test_sanitize_css_value_rejection(dangerous_input):
    with pytest.raises(ValueError):
        sanitize_css_value(dangerous_input)


def test_compile_and_validate_css_full_tree():
    tree = PageJSONTreeSchema(
        version="1.0.0",
        root=ComponentNodeSchema(
            id="hero-section",
            type="section",
            name="Hero",
            styles=ResponsiveStylesSchema(
                desktop=StylePropertiesSchema(
                    display="flex",
                    flexDirection="column",
                    paddingTop="4rem",
                    backgroundColor="#f4f9ff",
                ),
                tablet=StylePropertiesSchema(
                    paddingTop="3rem",
                ),
                mobile=StylePropertiesSchema(
                    paddingTop="1.5rem",
                    flexDirection="row",
                ),
            ),
            children=[
                ComponentNodeSchema(
                    id="title-1",
                    type="heading",
                    name="Title",
                    styles=ResponsiveStylesSchema(
                        desktop=StylePropertiesSchema(
                            fontSize="2.5rem",
                            color="#0a3d73",
                        ),
                        mobile=StylePropertiesSchema(
                            fontSize="1.5rem",
                        ),
                    ),
                )
            ],
        ),
        meta=PageMetaSchema(title="Test", slug="test"),
    )

    compiled_css, css_hash = compile_and_validate_css(tree)

    assert ".aether-node-hero-section" in compiled_css
    assert "background-color: #f4f9ff;" in compiled_css
    assert ".aether-node-title-1" in compiled_css
    assert "color: #0a3d73;" in compiled_css

    # Check media queries
    assert "@media (max-width: 1024px)" in compiled_css
    assert "@media (max-width: 640px)" in compiled_css
    assert "padding-top: 1.5rem;" in compiled_css

    # Check hash is non-empty 64-char sha256
    assert len(css_hash) == 64
