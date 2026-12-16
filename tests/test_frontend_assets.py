"""Public fonts must not fall through to the HTML entry point in production."""

from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from careertwin.frontend import mount_frontend_assets


@pytest.fixture(autouse=True)
def clean_database() -> None:
    """These static-route contracts never access a database or need schema resets."""


def test_public_fonts_are_binary_and_missing_files_are_not_spa_html(tmp_path: Path) -> None:
    fonts = tmp_path / "fonts"
    fonts.mkdir()
    font = b"wOF2-synthetic-font-fixture"
    (fonts / "example.woff2").write_bytes(font)
    (tmp_path / "private.txt").write_text("not public")
    app = FastAPI()
    mount_frontend_assets(app, tmp_path)
    with TestClient(app) as client:
        response = client.get("/fonts/example.woff2")
        assert response.status_code == 200
        assert response.content == font
        assert response.headers["content-type"] == "font/woff2"
        assert client.get("/fonts/missing.woff2").status_code == 404
        assert client.get("/fonts/%2e%2e/private.txt").status_code == 404
        assert client.get("/private.txt").status_code == 404
