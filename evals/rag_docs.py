# Reads the knowledge base so groundedness checks compare against the same text the app retrieves from.
import json
from pathlib import Path

_PATH = Path(__file__).resolve().parents[1] / "data" / "knowledge_base.json"
DOCS = {d["id"]: d["text"] for d in json.loads(_PATH.read_text())}
