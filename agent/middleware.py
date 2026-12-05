"""Model-call middleware: one place to observe every LLM request."""

from __future__ import annotations

import logging
import time
from typing import Any

from langchain.agents.middleware import AgentMiddleware, ModelRequest

logger = logging.getLogger("catalog_agent.middleware")


def _model_name(request: ModelRequest) -> str:
    model = request.model
    for attr in ("model_name", "model"):
        value = getattr(model, attr, None)
        if value:
            return str(value)
    return type(model).__name__


def _describe(request: ModelRequest) -> str:
    return (
        f"model={_model_name(request)} messages={len(request.messages)} "
        f"tools={len(request.tools)}"
    )


class StateBootstrap(AgentMiddleware):
    """Initialise reducer-backed fields before the first model/tool turn.

    LangGraph initialises a binary-operator channel with the first raw update
    when no initial value exists. Seeding ``[]`` here ensures the shortlist and
    provenance reducers run from the very first tool call.
    """

    def before_agent(self, state, runtime):
        updates: dict[str, Any] = {}
        if state.get("shortlist") is None:
            updates["shortlist"] = []
        if state.get("last_search_ids") is None:
            updates["last_search_ids"] = []
        return updates or None

    async def abefore_agent(self, state, runtime):
        return self.before_agent(state, runtime)


class ModelCallLogger(AgentMiddleware):
    """Wrap every model call with timing and a one-line audit log.

    This is deliberately thin: it does not rewrite prompts or retry blindly.
    The point is observability of the model boundary.
    """

    def wrap_model_call(self, request: ModelRequest, handler):
        started = time.perf_counter()
        try:
            response = handler(request)
            return response
        finally:
            elapsed = time.perf_counter() - started
            logger.info("model_call %s duration=%.2fs", _describe(request), elapsed)

    async def awrap_model_call(self, request: ModelRequest, handler):
        started = time.perf_counter()
        try:
            response = await handler(request)
            return response
        finally:
            elapsed = time.perf_counter() - started
            logger.info("model_call %s duration=%.2fs", _describe(request), elapsed)


__all__ = ["ModelCallLogger", "StateBootstrap"]
