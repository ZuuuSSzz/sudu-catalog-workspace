"""The four agent tools."""

from __future__ import annotations

import asyncio
import json
from typing import Annotated, Any, Dict, List

from langchain.tools import InjectedState, InjectedToolCallId, tool
from langchain_core.messages import ToolMessage
from langgraph.types import Command
from pydantic import BaseModel, Field

from app.config import settings
from services.catalog import ProductNotFound, compact_product, price_label
from services.limits import fit_json, fit_text
from services.runtime import default_config, get_engine, get_repository


class ShortlistItemInput(BaseModel):
    product_id: str = Field(description="Catalog id returned by search_products, e.g. P-0001")
    quantity: int = Field(default=1, description="Positive whole number of units")


def _tool_message(content: str, tool_call_id: str) -> ToolMessage:
    return ToolMessage(content=fit_text(content, settings.tool_char_limit), tool_call_id=tool_call_id)


@tool
async def search_products(
    query: str,
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
) -> Command:
    """Search the product catalog with semantic + keyword matching.

    Returns one of three statuses:
    - selected: one confident product; selected_product is updated.
    - needs_clarification: several plausible products; present the question and
      the numbered choices to the user, then wait for their pick.
    - no_results: nothing relevant; suggest broader terms.
    """
    decision = await asyncio.to_thread(get_engine().decide, query, default_config())

    if decision.status == "selected":
        result_hits = decision.hits[:1]
    elif decision.status == "needs_clarification":
        result_hits = decision.hits
    else:
        result_hits = []

    results = [
        compact_product(hit.product, include_description=False)
        for hit in result_hits
    ]
    ids = [row["id"] for row in results]

    payload: Dict[str, Any] = {
        "status": decision.status,
        "query": query,
        "message": decision.message,
        "results": results,
        "confidence": round(decision.confidence, 3),
    }
    if decision.status == "selected" and decision.hits:
        payload["selected_product"] = compact_product(
            decision.hits[0].product, include_description=True, max_description=400
        )

    content = fit_json(payload, settings.tool_char_limit)
    update: Dict[str, Any] = {
        "last_search_ids": ids,
        "messages": [_tool_message(content, tool_call_id)],
    }
    if decision.status == "selected" and decision.hits:
        update["selected_product"] = compact_product(
            decision.hits[0].product, include_description=True, max_description=400
        )
    else:
        # A new search that needs clarification or finds nothing invalidates the
        # previous selection; otherwise the sidebar shows a stale product.
        update["selected_product"] = None
    return Command(update=update)


@tool
def get_product_details(
    product_id: str,
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
) -> Command:
    """Fetch one product by id. Use it after the user chooses from a clarification.

    If product_id is empty, the currently selected product is used.
    """
    pid = (product_id or "").strip()
    if not pid:
        selected = state.get("selected_product") or {}
        pid = str(selected.get("id") or "").strip()

    if not pid:
        content = json.dumps(
            {
                "status": "error",
                "message": "No product id was provided and nothing is selected yet. Search first.",
            }
        )
        return Command(update={"messages": [_tool_message(content, tool_call_id)]})

    try:
        row = get_repository().get(pid)
    except ProductNotFound:
        content = json.dumps(
            {
                "status": "not_found",
                "product_id": pid,
                "message": (
                    f"I couldn't find product {pid}. "
                    "It may be a typo; search again and pick one of the returned ids."
                ),
            },
            ensure_ascii=False,
        )
        return Command(update={"messages": [_tool_message(content, tool_call_id)]})

    product = compact_product(row, include_description=True, max_description=700)
    content = json.dumps(
        {"status": "ok", "product": product, "price_label": price_label(row)},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return Command(
        update={
            "selected_product": product,
            "messages": [_tool_message(content, tool_call_id)],
        }
    )


@tool
def add_to_shortlist(
    items: List[ShortlistItemInput],
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
    replace: bool = False,
) -> Command:
    """Add one or more products to the shortlist, or replace the whole shortlist.

    Each item needs a product_id that came from search_products (or the current
    selected product) and a positive quantity. Quantities for an existing id are
    summed by the shortlist reducer. Set replace=True to clear and reset the
    shortlist first; an empty items list with replace=True clears it.
    Never pass zero or a negative quantity; ask the user to confirm instead.
    """
    allowed = {str(pid) for pid in (state.get("last_search_ids") or [])}
    selected = state.get("selected_product") or {}
    if selected.get("id"):
        allowed.add(str(selected["id"]))
    if replace:
        current = state.get("shortlist") or []
        if isinstance(current, dict):
            current = current.get("items") or []
        allowed.update(
            str(item.get("id"))
            for item in current
            if isinstance(item, dict) and item.get("id")
        )

    errors: List[str] = []
    entries: List[Dict[str, Any]] = []

    for item in items or []:
        if isinstance(item, dict):
            pid = str(item.get("product_id") or "").strip()
            quantity = item.get("quantity", 1)
        else:
            pid = str(getattr(item, "product_id", "") or "").strip()
            quantity = getattr(item, "quantity", 1)
        if not pid:
            errors.append("One item has an empty product_id.")
            continue
        if not isinstance(quantity, int) or quantity <= 0:
            errors.append(f"Quantity for {pid} must be a positive whole number.")
            continue
        try:
            row = get_repository().get(pid)
        except ProductNotFound:
            errors.append(f"{pid} does not exist in the catalog.")
            continue
        if pid not in allowed:
            errors.append(
                f"{pid} was not returned by a search. Search for it first and use the returned id."
            )
            continue
        entry = compact_product(row, include_description=False)
        entry["quantity"] = quantity
        entries.append(entry)

    if errors:
        content = json.dumps(
            {"status": "error", "message": "Nothing was added.", "errors": errors},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        return Command(update={"messages": [_tool_message(content, tool_call_id)]})

    action = "replace" if replace else "add"
    if replace and not entries:
        summary = "Shortlist cleared."
    else:
        summary = f"Added {sum(e['quantity'] for e in entries)} item(s) across {len(entries)} product(s)."
        if replace:
            summary = "Shortlist replaced. " + summary
    content = json.dumps(
        {
            "status": "ok",
            "action": action,
            "added": entries,
            "message": summary,
        },
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return Command(
        update={
            "shortlist": {"action": action, "items": entries},
            "messages": [_tool_message(content, tool_call_id)],
        }
    )


@tool
def view_shortlist(
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
) -> Command:
    """Show the current shortlist with merged quantities and a price total."""
    items = state.get("shortlist") or []
    if isinstance(items, dict):
        items = items.get("items") or []
    if not items:
        content = json.dumps(
            {"status": "empty", "message": "The shortlist is empty.", "items": []},
            ensure_ascii=False,
        )
        return Command(update={"messages": [_tool_message(content, tool_call_id)]})

    rows = []
    total = 0.0
    priced = 0
    for item in items:
        row = dict(item)
        price = row.get("price")
        quantity = int(row.get("quantity", 1))
        if isinstance(price, (int, float)):
            line_total = float(price) * quantity
            row["line_total"] = round(line_total, 2)
            total += line_total
            priced += 1
        rows.append(row)

    payload: Dict[str, Any] = {
        "status": "ok",
        "items": rows,
        "item_count": len(rows),
        "total_quantity": sum(int(r.get("quantity", 1)) for r in rows),
        "total_price": round(total, 2) if priced else None,
        "currency": "MYR",
        "message": f"{len(rows)} product line(s), {sum(int(r.get('quantity', 1)) for r in rows)} unit(s).",
    }
    content = fit_json(payload, settings.tool_char_limit)
    return Command(update={"messages": [_tool_message(content, tool_call_id)]})


__all__ = [
    "search_products",
    "get_product_details",
    "add_to_shortlist",
    "view_shortlist",
    "ShortlistItemInput",
]
