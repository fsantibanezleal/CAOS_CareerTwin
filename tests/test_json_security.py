"""The runtime must exclude the unpatched serializer, including transitive copies."""

from __future__ import annotations

import importlib.metadata
import importlib.util
import json

import meteorjson
import pytest


@pytest.fixture(autouse=True)
def clean_database() -> None:
    """Package and serializer contracts do not access the application database."""


def test_unpatched_orjson_is_not_installed_or_importable() -> None:
    with pytest.raises(importlib.metadata.PackageNotFoundError):
        importlib.metadata.version("orjson")
    assert importlib.util.find_spec("orjson") is None


def test_json_keys_do_not_leak_between_calls_or_change_privilege_fields() -> None:
    """Exercise the published cache-collision key against the patched implementation only."""
    assert meteorjson.loads(b'{"admin":false}') == {"admin": False}
    payload = b'{"group:tkim2bobgfja6gmln7n":true}'
    assert meteorjson.loads(payload) == json.loads(payload)
    assert "admin" not in meteorjson.loads(payload)
    document = {"admin": False, "skills": ["Python", "Analítica"], "years": 20}
    assert meteorjson.loads(meteorjson.dumps(document)) == document
