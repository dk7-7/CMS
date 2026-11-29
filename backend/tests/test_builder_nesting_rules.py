import time
import pytest
from pydantic import ValidationError
from app.schemas.pages import ComponentNodeSchema, PageJSONTreeSchema, PageMetaSchema, is_container_type

def test_container_types_recognized():
    assert is_container_type("section") is True
    assert is_container_type("container") is True
    assert is_container_type("columns") is True
    assert is_container_type("grid") is True

    # Leaf types must NOT be container types
    assert is_container_type("heading") is False
    assert is_container_type("text") is False
    assert is_container_type("button") is False
    assert is_container_type("image") is False
    assert is_container_type("divider") is False
    assert is_container_type("spacer") is False

def test_container_accepts_children():
    heading = ComponentNodeSchema(
        id="h-1",
        type="heading",
        name="Main Title",
        props={"text": "Hello World"}
    )
    section = ComponentNodeSchema(
        id="sec-1",
        type="section",
        name="Hero Section",
        children=[heading]
    )
    assert len(section.children) == 1
    assert section.children[0].id == "h-1"

def test_leaf_element_rejects_children():
    image = ComponentNodeSchema(
        id="img-1",
        type="image",
        name="Cover",
        props={"src": "https://example.com/img.png"}
    )
    with pytest.raises(ValidationError) as exc_info:
        ComponentNodeSchema(
            id="heading-1",
            type="heading",
            name="Title",
            children=[image]
        )
    assert "Leaf element type 'heading' cannot contain child elements" in str(exc_info.value)

def test_button_rejects_children():
    with pytest.raises(ValidationError) as exc_info:
        ComponentNodeSchema(
            id="btn-1",
            type="button",
            name="Submit",
            children=[
                ComponentNodeSchema(id="txt-1", type="text", name="Sub")
            ]
        )
    assert "Leaf element type 'button' cannot contain child elements" in str(exc_info.value)

def test_full_tree_schema_with_proper_nesting():
    tree = PageJSONTreeSchema(
        version="1.0.0",
        root=ComponentNodeSchema(
            id="root-section",
            type="section",
            name="Hero Section",
            children=[
                ComponentNodeSchema(id="h-1", type="heading", name="Title", props={"text": "Aether"}),
                ComponentNodeSchema(id="btn-1", type="button", name="CTA", props={"text": "Get Started"})
            ]
        ),
        meta=PageMetaSchema(title="Test Page", slug="test-page")
    )
    assert tree.root.type == "section"
    assert len(tree.root.children) == 2

def test_duplicate_insertion_prevention_logic():
    """
    Test debounce logic preventing double-insertion from drop + click event races.
    """
    class InsertionGuard:
        def __init__(self, debounce_ms=350):
            self.last_type = ""
            self.last_time = 0
            self.debounce_sec = debounce_ms / 1000.0
            self.items = []

        def insert(self, elem_type: str, now: float) -> bool:
            if self.last_type == elem_type and (now - self.last_time) < self.debounce_sec:
                return False  # Suppressed duplicate
            self.last_type = elem_type
            self.last_time = now
            self.items.append(elem_type)
            return True

    guard = InsertionGuard(debounce_ms=350)
    t0 = 1000.0

    # First event (e.g. drop)
    assert guard.insert("heading", t0) is True
    # Immediate second event (e.g. click firing 10ms later)
    assert guard.insert("heading", t0 + 0.01) is False
    # Only one heading inserted
    assert len(guard.items) == 1

    # Legitimate subsequent user click after 500ms
    assert guard.insert("heading", t0 + 0.5) is True
    assert len(guard.items) == 2

def test_responsive_override_cascade():
    """
    Verify style cascade: desktop -> tablet -> mobile.
    """
    def resolve_style(desktop, tablet=None, mobile=None, bp="desktop"):
        merged = dict(desktop)
        if bp in ("tablet", "mobile") and tablet:
            merged.update(tablet)
        if bp == "mobile" and mobile:
            merged.update(mobile)
        return merged

    desktop_styles = {"fontSize": "56px", "color": "#0a3d73", "padding": "80px"}
    tablet_styles = {"fontSize": "40px"}
    mobile_styles = {"fontSize": "28px", "padding": "48px"}

    # Desktop
    d = resolve_style(desktop_styles, tablet_styles, mobile_styles, bp="desktop")
    assert d["fontSize"] == "56px"
    assert d["color"] == "#0a3d73"
    assert d["padding"] == "80px"

    # Tablet
    t = resolve_style(desktop_styles, tablet_styles, mobile_styles, bp="tablet")
    assert t["fontSize"] == "40px"
    assert t["color"] == "#0a3d73"  # Inherited
    assert t["padding"] == "80px"   # Inherited

    # Mobile
    m = resolve_style(desktop_styles, tablet_styles, mobile_styles, bp="mobile")
    assert m["fontSize"] == "28px"  # Overridden
    assert m["color"] == "#0a3d73"  # Inherited from desktop
    assert m["padding"] == "48px"   # Overridden
