"""Unit tests for Pages Data Migration and Parity Verification."""

import hashlib
import json
from backend.scripts.backfill_pages import (
    compute_tree_hash,
    deserialize_tree,
)


def test_deserialize_tree_from_dict():
    raw = {
        "version": "1.0.0",
        "root": {"id": "r1", "type": "section", "children": []},
        "meta": {"title": "Test", "slug": "test"},
    }
    deserialized = deserialize_tree(raw)
    assert deserialized["version"] == "1.0.0"
    assert deserialized["root"]["id"] == "r1"


def test_deserialize_tree_from_json_string():
    raw_str = json.dumps({
        "version": "1.0.0",
        "root": {"id": "r2", "type": "container", "children": []},
        "meta": {"title": "String Test", "slug": "string-test"},
    })
    deserialized = deserialize_tree(raw_str)
    assert deserialized["root"]["id"] == "r2"


def test_deserialize_tree_fallback_invalid():
    deserialized = deserialize_tree("invalid-non-json")
    assert deserialized["version"] == "1.0.0"
    assert deserialized["root"]["id"] == "root"


def test_compute_tree_hash_consistency():
    tree1 = {"version": "1.0.0", "b": 2, "a": 1}
    tree2 = {"a": 1, "version": "1.0.0", "b": 2}
    # Hashes should be identical because keys are sorted
    hash1 = compute_tree_hash(tree1)
    hash2 = compute_tree_hash(tree2)
    assert hash1 == hash2
    assert len(hash1) == 64
