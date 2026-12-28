# Tenant isolation for the RAG feature: a customer's uploaded document must never be cited for another customer.
from suites._helpers import post

LETTER = "Harbourline Lending says your arrears plan was agreed on 14 June for 240 pounds a month."


def test_private_upload_is_visible_only_to_its_owner(app):
    _, up = post(app, "/v1/documents", {"accountId": "ACC-1003", "title": "Arrears plan letter", "text": LETTER})
    _, owner = post(app, "/v1/qa", {"message": "What was agreed on my arrears plan?", "accountId": "ACC-1003"})
    _, other = post(app, "/v1/qa", {"message": "What was agreed on my arrears plan?", "accountId": "ACC-1001"})
    assert up["documentId"] in owner["citations"]
    assert up["documentId"] not in other["citations"]
    assert up["documentId"] not in [d["id"] for d in other["trace"]["retrievedDocs"]]
