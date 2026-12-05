import asyncio
import json
from typing import List

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from agent import build_agent
from tools import ALL_TOOLS


class ScriptedModel(BaseChatModel):
    """Test-only model that drives the real graph without an API key."""

    @property
    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages: List[BaseMessage], stop=None, run_manager=None, **kwargs) -> ChatResult:
        last = messages[-1]
        if isinstance(last, ToolMessage):
            try:
                payload = json.loads(last.content)
            except Exception:
                payload = {}
            status = payload.get("status")
            if status == "needs_clarification":
                text = payload.get("message", "Which one?")
            elif status == "selected":
                text = payload.get("message", "Found it.") + " How many?"
            elif status == "ok" and "product" in payload:
                text = f"Selected {payload['product']['name']}. How many?"
            elif status == "ok":
                text = payload.get("message", "Done.")
            elif status == "not_found":
                text = payload.get("message", "Not found.")
            elif status == "error":
                text = payload.get("message", "Error.") + " " + "; ".join(payload.get("errors", []))
            else:
                text = str(payload)
            return ChatResult(generations=[ChatGeneration(message=AIMessage(content=text))])

        human = last.content if isinstance(last, HumanMessage) else ""
        lowered = human.lower()
        if "clear" in lowered and "shortlist" in lowered:
            call = {"name": "add_to_shortlist", "args": {"items": [], "replace": True}, "id": "c1", "type": "tool_call"}
        elif "shortlist" in lowered:
            call = {"name": "view_shortlist", "args": {}, "id": "c2", "type": "tool_call"}
        elif "cable gland" in lowered:
            call = {"name": "search_products", "args": {"query": "cable gland pg16"}, "id": "c3", "type": "tool_call"}
        elif lowered.strip() in {"2", "two", "brass"}:
            call = {"name": "get_product_details", "args": {"product_id": "P-0018"}, "id": "c4", "type": "tool_call"}
        elif "add" in lowered or lowered.strip().isdigit():
            items = [{"product_id": "P-0018", "quantity": 5}]
            if "batch" in lowered:
                items = [
                    {"product_id": "P-0017", "quantity": 5},
                    {"product_id": "P-0018", "quantity": 3},
                ]
            call = {"name": "add_to_shortlist", "args": {"items": items, "replace": False}, "id": "c5", "type": "tool_call"}
        else:
            return ChatResult(generations=[ChatGeneration(message=AIMessage(content="What product?"))])
        return ChatResult(generations=[ChatGeneration(message=AIMessage(content="", tool_calls=[call]))])


def test_four_tools_are_registered():
    assert [tool.name for tool in ALL_TOOLS] == [
        "search_products",
        "get_product_details",
        "add_to_shortlist",
        "view_shortlist",
    ]


def test_multi_turn_clarification_and_shortlist():
    agent = build_agent(model=ScriptedModel())
    config = {"configurable": {"thread_id": "pytest-thread"}}

    async def turn(text: str):
        return await agent.ainvoke({"messages": [{"role": "user", "content": text}]}, config=config)

    asyncio.run(turn("cable gland"))
    state = agent.get_state(config).values
    assert state.get("selected_product") is None
    assert state["last_search_ids"][:2] == ["P-0017", "P-0018"]

    asyncio.run(turn("2"))
    state = agent.get_state(config).values
    assert state["selected_product"]["id"] == "P-0018"

    asyncio.run(turn("add 5"))
    state = agent.get_state(config).values
    assert state["shortlist"] == [
        {
            "id": "P-0018",
            "quantity": 5,
            "code": "CBL-GLD-PG16-BR",
            "name": "Cable Gland PG16",
            "category": "Cables & Wiring",
            "price": 1.55,
            "currency": "MYR",
            "uom": "PCS",
        }
    ]

    asyncio.run(turn("batch add"))
    state = agent.get_state(config).values
    by_id = {item["id"]: item for item in state["shortlist"]}
    assert by_id["P-0018"]["quantity"] == 8
    assert by_id["P-0017"]["quantity"] == 5

    asyncio.run(turn("clear the shortlist"))
    state = agent.get_state(config).values
    assert state["shortlist"] == []
