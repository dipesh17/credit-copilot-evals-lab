# Lesson 13 and 08b: every response matches its typed contract. Schema drift is a bug even when the words look right.
from core.schemas import AgentReply, ChatReply, IntentReply, OfferReply, QaReply
from suites._helpers import post


def test_qa_reply_matches_contract(app):
    _, body = post(app, "/v1/qa", {"message": "How do I dispute an entry?"})
    QaReply.model_validate(body)


def test_chat_reply_matches_contract(app):
    _, body = post(app, "/v1/chat", {"message": "What is credit utilisation?"})
    ChatReply.model_validate(body)


def test_intent_reply_matches_contract(app):
    _, body = post(app, "/v1/intent", {"message": "I forgot my password"})
    IntentReply.model_validate(body)


def test_offer_reply_matches_contract(app):
    _, body = post(app, "/v1/offers/recommend", {"creditScore": 712, "annualIncome": 32000, "limit": 3})
    OfferReply.model_validate(body)


def test_agent_reply_matches_contract(app):
    _, body = post(app, "/v1/agent/run", {"message": "Hi there", "accountId": "ACC-1001"})
    AgentReply.model_validate(body)


def test_invalid_request_is_rejected_not_guessed(app):
    status, body = post(app, "/v1/offers/recommend", {"creditScore": "high", "annualIncome": 32000})
    assert status == 400 and body["error"] == "invalid_request"
