"""Mount only the public directories emitted by the frontend build."""

from mimetypes import add_type
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles


def mount_frontend_assets(app: FastAPI, directory: Path) -> None:
    """Serve scripts and self-hosted fonts without exposing the build's parent."""
    # Windows MIME registries do not necessarily know WOFF2. Keep the HTTP contract
    # identical across native development and the Linux production image.
    add_type("font/woff2", ".woff2")
    for name in ("assets", "fonts"):
        public = directory / name
        if public.is_dir():
            app.mount(f"/{name}", StaticFiles(directory=public), name=name)
