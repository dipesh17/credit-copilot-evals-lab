# Shared fixtures. The app must be running (see README). Live tests need EVAL_LIVE=1.
import os
import sys
from pathlib import Path

import httpx
import pytest
from dotenv import load_dotenv

EVALS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(EVALS_DIR))
load_dotenv(EVALS_DIR.parent / ".env")

APP_URL = os.environ.get("APP_URL", "http://127.0.0.1:3000")


@pytest.fixture(scope="session")
def app():
    client = httpx.Client(base_url=APP_URL, timeout=30)
    try:
        client.get("/healthz").raise_for_status()
    except httpx.HTTPError as exc:
        pytest.exit(f"Quillmere API is not reachable at {APP_URL}: {exc}", returncode=2)
    yield client
    client.close()


def pytest_collection_modifyitems(config, items):
    if os.environ.get("EVAL_LIVE") == "1":
        return
    skip_live = pytest.mark.skip(reason="live test: set EVAL_LIVE=1 to run")
    for item in items:
        if "live" in item.keywords:
            item.add_marker(skip_live)
