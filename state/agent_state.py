"""Agent state and reducers for the product catalog agent."""

from __future__ import annotations

from typing import Annotated, Any, Dict, List, Optional, TypedDict

from langgraph.graph.message import add_messages


def _coerce_item(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Normalise one shortlist item. Returns None if it has no usable id."""
    if not isinstance(item, dict):
        return None
    product_id = str(item.get("id") or item.get("product_id") or "").strip()
    if not product_id:
        return None
    try:
        quantity = int(item.get("quantity", 1))
    except (TypeError, ValueError):
        quantity = 1
    if quantity <= 0:
        quantity = 1
    clean: Dict[str, Any] = {
        "id": product_id,
        "quantity": quantity,
    }
    for key in ("code", "name", "category", "price", "currency", "uom"):
        if item.get(key) is not None:
            clean[key] = item[key]
    return clean


def add_shortlist_items(
    current: Optional[List[Dict[str, Any]]],
    update: Any,
) -> Optional[List[Dict[str, Any]]]:
    """Reducer for the shortlist.

    - A plain list or ``{"action": "add", "items": [...]}`` appends items and
      sums quantities for an existing ``id``.
    - ``{"action": "replace", "items": [...]}`` clears the list first; an
      omitted/empty ``items`` list clears it entirely.
    - ``None`` leaves the current value untouched.
    """
    if update is None:
        return current

    if isinstance(update, dict) and update.get("action") == "replace":
        incoming = update.get("items") or []
        return [item for item in (_coerce_item(i) for i in incoming) if item]

    if isinstance(update, dict) and "items" in update:
        incoming = update.get("items") or []
    elif isinstance(update, dict):
        incoming = [update]
    elif isinstance(update, list):
        incoming = update
    else:
        return current

    merged: List[Dict[str, Any]] = [
        dict(item) for item in (current or []) if isinstance(item, dict) and item.get("id")
    ]
    positions = {str(item["id"]): pos for pos, item in enumerate(merged)}

    for raw in incoming:
        item = _coerce_item(raw)
        if not item:
            continue
        key = item["id"]
        if key in positions:
            existing = merged[positions[key]]
            existing["quantity"] = int(existing.get("quantity", 0)) + item["quantity"]
            for field in ("code", "name", "category", "price", "currency", "uom"):
                if field in item:
                    existing[field] = item[field]
        else:
            positions[key] = len(merged)
            merged.append(item)

    return merged


def replace_list(current: Optional[List[str]], update: Any) -> List[str]:
    """Simple replace reducer used for provenance (last search ids)."""
    if update is None:
        return list(current or [])
    if isinstance(update, str):
        return [update]
    return [str(item) for item in update]


def merge_selected_product(
    current: Optional[Dict[str, Any]],
    update: Optional[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Accept concurrent tool updates to the current selection.

    A model may issue two search_products calls in one turn (for example,
    "nut and safety helmet"). Without a reducer LangGraph rejects the second
    write to selected_product with INVALID_CONCURRENT_GRAPH_UPDATE.
    """
    if update is None:
        return None
    return update


class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    selected_product: Annotated[Optional[Dict[str, Any]], merge_selected_product]
    shortlist: Annotated[Optional[List[Dict]], add_shortlist_items]
    # Provenance: ids returned by the most recent search. Used by
    # add_to_shortlist to reject ids the agent invented.
    last_search_ids: Annotated[List[str], replace_list]
