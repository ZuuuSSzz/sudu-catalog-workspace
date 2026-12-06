import asyncio
import json

from app.config import settings
from tools import add_to_shortlist, get_product_details, search_products, view_shortlist


def run_async(coro):
    return asyncio.run(coro)


def test_search_tool_returns_command_within_budget():
    result = run_async(search_products.coroutine(query="cable gland pg16", state={}, tool_call_id="t1"))
    assert result.update["last_search_ids"]
    content = result.update["messages"][0].content
    assert len(content) <= settings.tool_char_limit
    payload = json.loads(content)
    assert payload["status"] == "needs_clarification"


def test_search_selects_one_product_and_updates_state():
    result = run_async(search_products.coroutine(query="CBL-PVC-25", state={}, tool_call_id="t2"))
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "selected"
    assert len(payload["results"]) == 1
    assert result.update["selected_product"]["id"] == "P-0011"


def test_search_clears_stale_selection_on_clarification():
    result = run_async(
        search_products.coroutine(
            query="cable gland pg16",
            state={"selected_product": {"id": "P-0018"}},
            tool_call_id="t10",
        )
    )
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "needs_clarification"
    assert result.update["selected_product"] is None


def test_details_not_found_is_graceful():
    result = get_product_details.func(product_id="P-9999", state={}, tool_call_id="t3")
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "not_found"


def test_add_rejects_unsearched_id():
    state = {"last_search_ids": ["P-0018"], "selected_product": None, "shortlist": []}
    result = add_to_shortlist.func(
        items=[{"product_id": "P-0001", "quantity": 1}], state=state, tool_call_id="t4", replace=False
    )
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "error"
    assert "not returned by a search" in payload["errors"][0]


def test_add_rejects_bad_quantity():
    state = {"last_search_ids": ["P-0018"], "selected_product": None, "shortlist": []}
    result = add_to_shortlist.func(
        items=[{"product_id": "P-0018", "quantity": 0}], state=state, tool_call_id="t5", replace=False
    )
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "error"


def test_add_batch_and_reducer_merge():
    state = {"last_search_ids": ["P-0017", "P-0018"], "selected_product": None, "shortlist": [{"id": "P-0018", "quantity": 5}]}
    result = add_to_shortlist.func(
        items=[{"product_id": "P-0017", "quantity": 5}, {"product_id": "P-0018", "quantity": 3}],
        state=state,
        tool_call_id="t6",
        replace=False,
    )
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "ok"
    # The actual channel reducer applies on top of the existing 5; the command
    # carries the action, not a pre-merged list.
    assert result.update["shortlist"]["action"] == "add"
    assert len(result.update["shortlist"]["items"]) == 2


def test_replace_can_correct_an_existing_shortlist_line():
    state = {
        "last_search_ids": [],
        "selected_product": None,
        "shortlist": [{"id": "P-0004", "quantity": 10}],
    }
    result = add_to_shortlist.func(
        items=[{"product_id": "P-0004", "quantity": 7}],
        state=state,
        tool_call_id="t11",
        replace=True,
    )
    payload = json.loads(result.update["messages"][0].content)
    assert payload["status"] == "ok"
    assert result.update["shortlist"]["action"] == "replace"
    assert result.update["shortlist"]["items"][0]["quantity"] == 7


def test_view_shortlist_handles_empty_and_priced():
    empty = view_shortlist.func(state={"shortlist": []}, tool_call_id="t7")
    assert json.loads(empty.update["messages"][0].content)["status"] == "empty"

    state = {
        "shortlist": [
            {"id": "P-0018", "name": "Cable Gland PG16", "quantity": 8, "price": 1.55, "uom": "PCS"},
        ]
    }
    result = view_shortlist.func(state=state, tool_call_id="t8")
    payload = json.loads(result.update["messages"][0].content)
    assert payload["total_quantity"] == 8
    assert payload["total_price"] == 12.4
    assert len(result.update["messages"][0].content) <= settings.tool_char_limit


def test_long_product_details_stay_under_budget():
    result = get_product_details.func(product_id="P-0061", state={}, tool_call_id="t9")
    content = result.update["messages"][0].content
    assert len(content) <= settings.tool_char_limit
    payload = json.loads(content)
    assert payload["product"]["id"] == "P-0061"
