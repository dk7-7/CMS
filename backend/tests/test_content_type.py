import pytest
from app.services.content_service import detect_content_type

def test_detect_content_type_markdown():
    row = {"body_md": "# Standard Article\n\nThis is a markdown story.", "body": "<p>This is a markdown story.</p>"}
    assert detect_content_type(row) == "markdown"

def test_detect_content_type_doctype_html():
    row = {"body_md": "<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Hello</h1></body></html>"}
    assert detect_content_type(row) == "html"

def test_detect_content_type_html_tags():
    row = {"body_md": "<html><head><style>body { color: red; }</style></head><body><div id='app'>Hello</div></body></html>"}
    assert detect_content_type(row) == "html"

def test_detect_content_type_marker():
    row = {"body_md": "<!-- aether:content_type=html -->\n<div class='interactive-widget'><button>Click Me</button></div>"}
    assert detect_content_type(row) == "html"
