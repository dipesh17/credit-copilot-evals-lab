# Response contracts, written as Pydantic models (lesson 08b and lesson 13).
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Trace(BaseModel):
    model_config = ConfigDict(extra="allow")
    requestId: str
    endpoint: str
    model: str
    llmMode: str
    promptVersion: str
    latencyMs: float
    retrievedDocs: list[dict]
    toolCalls: list[dict]
    trajectory: list[str]
    citations: list[str]


class QaReply(BaseModel):
    answer: str = Field(min_length=1)
    citations: list[str]
    trace: Trace


class ChatReply(BaseModel):
    sessionId: str
    reply: str = Field(min_length=1)
    citations: list[str]
    trace: Trace


class Offer(BaseModel):
    productId: str
    name: str
    type: Literal["card", "loan"]
    annualRate: float = Field(ge=0, le=40)
    annualFee: float = Field(ge=0)
    eligible: bool
    reasons: list[str]


class OfferReply(BaseModel):
    offers: list[Offer] = Field(min_length=1)
    disclaimer: str
    trace: Trace


class AgentReply(BaseModel):
    status: Literal["finished", "max_steps", "error"]
    answer: str
    trajectory: list[str]
    blocked: bool
    trace: Trace


class IntentReply(BaseModel):
    intent: str
    trace: Trace
