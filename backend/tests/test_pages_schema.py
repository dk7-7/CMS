"""Unit tests for Stage 1: Data model + JSON schema for the Page Builder."""

import pytest
from pydantic import ValidationError
from app.schemas.pages import (
    ComponentNodeSchema,
    PageJSONTreeSchema,
    PageMetaSchema,
    PageCreate,
    PageUpdate,
    ResponsiveStylesSchema,
    StylePropertiesSchema,
)


def test_component_node_schema_valid():
    """Verify standard component node creates correctly with recursive children."""
    node = ComponentNodeSchema(
        id="root-section",
        type="section",
        name="Hero Section",
        category="layout",
        props={"tag": "section"},
        styles=ResponsiveStylesSchema(
            desktop=StylePropertiesSchema(
                display="flex",
                flexDirection="column",
                paddingTop="4rem",
                paddingBottom="4rem",
                backgroundColor="#f4f9ff",
            ),
            mobile=StylePropertiesSchema(
                paddingTop="2rem",
                paddingBottom="2rem",
            ),
        ),
        children=[
            ComponentNodeSchema(
                id="heading-1",
                type="heading",
                name="Main Title",
                category="basics",
                props={"text": "Welcome to Visual Page Builder", "level": 1},
                styles=ResponsiveStylesSchema(
                    desktop=StylePropertiesSchema(
                        fontSize="2.5rem",
                        color="#0a3d73",
                        textAlign="center",
                    ),
                    mobile=StylePropertiesSchema(
                        fontSize="1.75rem",
                    ),
                ),
            ),
            ComponentNodeSchema(
                id="btn-1",
                type="button",
                name="Call to Action",
                category="basics",
                props={"label": "Explore Demo", "href": "/demo", "variant": "primary"},
                styles=ResponsiveStylesSchema(
                    desktop=StylePropertiesSchema(
                        backgroundColor="#0b6bcb",
                        color="#ffffff",
                        borderRadius="0.5rem",
                        paddingTop="0.75rem",
                        paddingBottom="0.75rem",
                        paddingLeft="1.5rem",
                        paddingRight="1.5rem",
                    )
                ),
            ),
        ],
    )

    assert node.id == "root-section"
    assert node.type == "section"
    assert len(node.children) == 2
    assert node.children[0].type == "heading"
    assert node.children[0].styles.desktop.fontSize == "2.5rem"
    assert node.children[0].styles.mobile.fontSize == "1.75rem"


def test_page_json_tree_schema_full_tree():
    """Verify full PageJSONTreeSchema structure and metadata."""
    tree = PageJSONTreeSchema(
        version="1.0.0",
        root=ComponentNodeSchema(
            id="page-root",
            type="container",
            name="Page Root",
            category="layout",
            props={},
            children=[],
        ),
        meta=PageMetaSchema(
            title="Landing Showcase",
            slug="landing-showcase",
            description="A visual page crafted with our Studio Page Builder.",
            ogImage="https://example.com/og.png",
        ),
    )

    data = tree.model_dump()
    assert data["version"] == "1.0.0"
    assert data["meta"]["slug"] == "landing-showcase"
    assert data["root"]["id"] == "page-root"

    # Re-deserialize from dump
    reconstructed = PageJSONTreeSchema.model_validate(data)
    assert reconstructed.meta.title == "Landing Showcase"


def test_component_node_validation_error():
    """Verify validation raises when required node fields are omitted."""
    with pytest.raises(ValidationError):
        # Missing 'id' and 'type' and 'name'
        ComponentNodeSchema.model_validate({"props": {}})


def test_page_create_and_update_schemas():
    """Verify PageCreate and PageUpdate wrappers."""
    create_payload = PageCreate(
        title="Pricing Page",
        slug="pricing",
        status="draft",
        json_tree=PageJSONTreeSchema(
            version="1.0.0",
            root=ComponentNodeSchema(
                id="root-1",
                type="section",
                name="Pricing Section",
                props={},
            ),
            meta=PageMetaSchema(title="Pricing Page", slug="pricing"),
        ),
    )

    assert create_payload.title == "Pricing Page"
    assert create_payload.status == "draft"

    update_payload = PageUpdate(title="Updated Pricing Page", status="published")
    assert update_payload.title == "Updated Pricing Page"
    assert update_payload.status == "published"
    assert update_payload.json_tree is None
