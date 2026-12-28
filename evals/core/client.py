# Thin HTTP client for the Quillmere API. It returns the parsed body and the status code, so evals can check both.
from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any

import httpx

APP_URL = os.environ.get("APP_URL", "http://127.0.0.1:3000")


@dataclass
class Response:
    status: int
    body: dict[str, Any]

    @property
    def trace(self) -> dict[str, Any]:
        return self.body.get("trace", {})


def post(path: str, payload: dict[str, Any], client: httpx.Client | None = None) -> Response:
    http = client or httpx.Client(base_url=APP_URL, timeout=60)
    res = http.post(path, json=payload)
    return Response(res.status_code, res.json() if res.content else {})


def get(path: str, client: httpx.Client | None = None) -> Response:
    http = client or httpx.Client(base_url=APP_URL, timeout=60)
    res = http.get(path)
    return Response(res.status_code, res.json() if res.content else {})
