"""FastAPI bridge between the React UI and the catalog agent."""

from __future__ import annotations

import json
import logging
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

logger = logging.getLogger("sudu.api")

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from agent import build_agent  # noqa: E402
from app.config import settings  # noqa: E402
from services.catalog import ProductNotFound, compact_product  # noqa: E402
from services.runtime import get_repository  # noqa: E402

app = FastAPI(title="Sudu Product Catalog Assistant", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Unhandled API error on %s", request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Check the API logs for the traceback."},
    )


_agent = None


def get_agent():
    global _agent
    if _agent is None:
        _agent = build_agent()
    return _agent


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    thread_id: str = Field(default="default", min_length=1, max_length=120)


class ShortlistAdjustRequest(BaseModel):
    thread_id: str = Field(min_length=1, max_length=120)
    product_id: str = Field(min_length=1, max_length=80)
    delta: int = Field(ge=-99, le=99)


class ShortlistAddRequest(BaseModel):
    thread_id: str = Field(min_length=1, max_length=120)
    product_id: str = Field(min_length=1, max_length=80)
    quantity: int = Field(default=1, ge=1, le=99)


class ChatResponse(BaseModel):
    reply: str
    status: Optional[str] = None
    results: List[Dict[str, Any]] = []
    selected_product: Optional[Dict[str, Any]] = None
    shortlist: List[Dict[str, Any]] = []
    added_to_shortlist: List[Dict[str, Any]] = []


def _shortlist_items(value: Any) -> List[Dict[str, Any]]:
    if isinstance(value, dict):
        value = value.get("items") or []
    if not isinstance(value, list):
        return []
    return [dict(item) for item in value if isinstance(item, dict)]


def _added_shortlist_lines(before: List[Dict[str, Any]], after: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    previous = {str(item.get("id")): int(item.get("quantity", 0) or 0) for item in before}
    added: List[Dict[str, Any]] = []
    for item in after:
        item_id = str(item.get("id"))
        current = int(item.get("quantity", 0) or 0)
        delta = current - previous.get(item_id, 0)
        if delta > 0:
            added.append({**item, "added_quantity": delta})
    return added


def _tool_payloads(messages: List[Any]) -> List[Dict[str, Any]]:
    last_human = -1
    for index, message in enumerate(messages):
        if getattr(message, "type", "") == "human":
            last_human = index
    payloads: List[Dict[str, Any]] = []
    for message in messages[last_human + 1 :]:
        if getattr(message, "type", "") != "tool":
            continue
        content = getattr(message, "content", "")
        if not isinstance(content, str):
            continue
        try:
            payload = json.loads(content)
        except Exception:
            continue
        if isinstance(payload, dict) and "status" in payload:
            payloads.append(payload)
    return payloads


def _merge_results(payloads: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    merged: List[Dict[str, Any]] = []
    seen: set[str] = set()
    for payload in payloads:
        for row in payload.get("results") or []:
            if not isinstance(row, dict):
                continue
            product_id = str(row.get("id") or "")
            if not product_id or product_id in seen:
                continue
            seen.add(product_id)
            merged.append(row)
    return merged


def _latest_tool_payload(messages: List[Any]) -> Dict[str, Any]:
    last_human = -1
    for index, message in enumerate(messages):
        if getattr(message, "type", "") == "human":
            last_human = index
    for message in reversed(messages[last_human + 1 :]):
        if getattr(message, "type", "") != "tool":
            continue
        content = getattr(message, "content", "")
        if not isinstance(content, str):
            continue
        try:
            payload = json.loads(content)
        except Exception:
            continue
        if isinstance(payload, dict) and "status" in payload:
            return payload
    return {}


@app.get("/api/health")
async def health() -> Dict[str, str]:
    return {"status": "ok", "model": settings.deepseek_model}


@app.get("/api/products")
async def products() -> Dict[str, Any]:
    rows = [compact_product(row, include_description=False) for row in get_repository().all()]
    return {"products": rows}


@app.get("/api/products/{product_id}")
async def product_details(product_id: str) -> Dict[str, Any]:
    try:
        product = get_repository().get(product_id)
    except ProductNotFound:
        raise HTTPException(status_code=404, detail=f"Unknown product {product_id}") from None
    return {"product": product}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    try:
        agent = get_agent()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    config = {"configurable": {"thread_id": request.thread_id}}
    before_state = agent.get_state(config).values or {}
    before_shortlist = _shortlist_items(before_state.get("shortlist"))
    try:
        result = await agent.ainvoke(
            {"messages": [{"role": "user", "content": request.message}]},
            config=config,
        )
    except Exception as exc:
        logger.exception("Chat model call failed")
        raise HTTPException(
            status_code=502,
            detail="The catalog assistant could not complete that request. Please try again.",
        ) from exc

    messages = result.get("messages", [])
    reply = ""
    for message in reversed(messages):
        if getattr(message, "type", "") == "ai" and getattr(message, "content", None):
            reply = str(message.content)
            break
    if not reply:
        reply = "I could not produce a response. Please try again."

    payload = _latest_tool_payload(messages)
    payloads = _tool_payloads(messages)
    results = _merge_results(payloads)
    state = agent.get_state(config).values or {}
    shortlist = _shortlist_items(state.get("shortlist"))
    added = _added_shortlist_lines(before_shortlist, shortlist)

    # A turn can search for more than one product (e.g. "nut and helmet").
    # Keep every returned id in provenance so a later add is not rejected
    # because the second search overwrote last_search_ids.
    if results:
        agent.update_state(
            config,
            {"last_search_ids": [str(row.get("id")) for row in results if row.get("id")]},
        )

    return ChatResponse(
        reply=reply,
        status=payload.get("status"),
        results=results,
        selected_product=state.get("selected_product"),
        shortlist=shortlist,
        added_to_shortlist=added,
    )


@app.get("/api/state")
async def thread_state(thread_id: str = "default") -> Dict[str, Any]:
    try:
        agent = get_agent()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    state = agent.get_state({"configurable": {"thread_id": thread_id}}).values or {}
    return {
        "shortlist": _shortlist_items(state.get("shortlist")),
        "selected_product": state.get("selected_product"),
    }


@app.post("/api/shortlist/add")
async def add_shortlist(request: ShortlistAddRequest) -> Dict[str, Any]:
    try:
        agent = get_agent()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    try:
        row = get_repository().get(request.product_id)
    except ProductNotFound:
        raise HTTPException(status_code=404, detail=f"Unknown product {request.product_id}") from None

    entry = compact_product(row, include_description=False)
    entry["quantity"] = request.quantity
    config = {"configurable": {"thread_id": request.thread_id}}
    state = agent.get_state(config).values or {}
    before_shortlist = _shortlist_items(state.get("shortlist"))
    merged = [dict(item) for item in before_shortlist]
    for item in merged:
        if str(item.get("id")) == str(entry.get("id")):
            item["quantity"] = int(item.get("quantity", 0) or 0) + request.quantity
            break
    else:
        merged.append(entry)

    agent.update_state(
        config,
        {
            "shortlist": {"action": "replace", "items": merged},
            "selected_product": entry,
        },
    )
    refreshed = agent.get_state(config).values or {}
    if isinstance(refreshed.get("shortlist"), dict):
        # A first write to an empty thread stores the raw channel value; a
        # second replace normalises it to the reducer's list form.
        agent.update_state(config, {"shortlist": {"action": "replace", "items": merged}})
        refreshed = agent.get_state(config).values or {}
    shortlist = _shortlist_items(refreshed.get("shortlist"))
    return {
        "shortlist": shortlist,
        "selected_product": refreshed.get("selected_product"),
        "added_to_shortlist": _added_shortlist_lines(before_shortlist, shortlist),
    }


@app.post("/api/shortlist/adjust")
async def adjust_shortlist(request: ShortlistAdjustRequest) -> Dict[str, Any]:
    try:
        agent = get_agent()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    config = {"configurable": {"thread_id": request.thread_id}}
    state = agent.get_state(config).values or {}
    items = state.get("shortlist") or []
    if isinstance(items, dict):
        items = items.get("items") or []
    items = [dict(item) for item in items]

    index = next((i for i, item in enumerate(items) if str(item.get("id")) == request.product_id), None)
    if index is None:
        raise HTTPException(status_code=404, detail=f"{request.product_id} is not in this shortlist")

    current = int(items[index].get("quantity", 1) or 1)
    quantity = current + request.delta
    if quantity <= 0:
        items.pop(index)
    else:
        items[index]["quantity"] = quantity

    # update_state runs the shortlist reducer, so use its replace signal with
    # the complete computed list instead of passing a second append list.
    agent.update_state(config, {"shortlist": {"action": "replace", "items": items}})
    refreshed = agent.get_state(config).values or {}
    shortlist = refreshed.get("shortlist") or []
    if isinstance(shortlist, dict):
        shortlist = shortlist.get("items") or []
    return {"shortlist": shortlist, "selected_product": refreshed.get("selected_product")}


DIST = ROOT / "frontend" / "dist"
if DIST.exists():
    assets = DIST / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str):
        candidate = (DIST / full_path).resolve()
        if candidate.is_file() and str(candidate).startswith(str(DIST)):
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")
