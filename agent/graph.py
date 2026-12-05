"""Build the LangChain 1.0 agent graph."""

from __future__ import annotations

from typing import Any

from langchain.agents import create_agent
from langchain_deepseek import ChatDeepSeek
from langgraph.checkpoint.memory import InMemorySaver

from agent.middleware import ModelCallLogger, StateBootstrap
from agent.prompts import SYSTEM_PROMPT
from app.config import settings
from state.agent_state import AgentState
from tools import ALL_TOOLS


def build_agent(
    *,
    api_key: str | None = None,
    model_name: str | None = None,
    model: Any | None = None,
    checkpointer: Any | None = None,
):
    """Create the agent. Pass ``model`` to inject a test model."""
    if model is None:
        key = api_key or settings.deepseek_api_key
        if not key:
            raise RuntimeError(
                "DEEPSEEK_API_KEY is not set. Add it to .env (see .env.example) before starting the agent."
            )
        model = ChatDeepSeek(
            model=model_name or settings.deepseek_model,
            temperature=0,
            api_key=key,
        )
    return create_agent(
        model=model,
        tools=ALL_TOOLS,
        system_prompt=SYSTEM_PROMPT,
        middleware=[StateBootstrap(), ModelCallLogger()],
        state_schema=AgentState,
        checkpointer=checkpointer or InMemorySaver(),
        name="catalog_agent",
    )


__all__ = ["build_agent"]
