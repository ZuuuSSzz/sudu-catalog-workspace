from state.agent_state import add_shortlist_items, merge_selected_product, replace_list


def test_add_appends_and_sums_quantities():
    current = [{"id": "P-1", "quantity": 2, "name": "A"}]
    update = {"action": "add", "items": [{"id": "P-1", "quantity": 3}, {"id": "P-2", "quantity": 1}]}
    result = add_shortlist_items(current, update)
    assert result is not None
    by_id = {item["id"]: item for item in result}
    assert by_id["P-1"]["quantity"] == 5
    assert by_id["P-2"]["quantity"] == 1
    assert len(result) == 2


def test_replace_clears_then_adds():
    current = [{"id": "P-1", "quantity": 2}]
    result = add_shortlist_items(current, {"action": "replace", "items": [{"id": "P-9", "quantity": 4}]})
    assert result == [{"id": "P-9", "quantity": 4}]


def test_replace_with_empty_items_clears():
    current = [{"id": "P-1", "quantity": 2}]
    assert add_shortlist_items(current, {"action": "replace", "items": []}) == []


def test_none_update_keeps_current():
    current = [{"id": "P-1", "quantity": 2}]
    assert add_shortlist_items(current, None) is current


def test_plain_list_is_added():
    result = add_shortlist_items(None, [{"id": "P-1", "quantity": 1}])
    assert result == [{"id": "P-1", "quantity": 1}]


def test_bad_items_are_skipped_and_quantities_coerced():
    result = add_shortlist_items(None, [{"id": "", "quantity": 1}, {"id": "P-2", "quantity": 0}, "nope"])
    assert result == [{"id": "P-2", "quantity": 1}]


def test_replace_list_reducer():
    assert replace_list(["a"], ["b", "c"]) == ["b", "c"]
    assert replace_list(["a"], None) == ["a"]
    assert replace_list(None, "x") == ["x"]


def test_selected_product_accepts_concurrent_tool_updates():
    first = {"id": "P-0004", "name": "Hex Nut M12"}
    second = {"id": "P-0048", "name": "Safety Helmet"}
    assert merge_selected_product(None, first) == first
    assert merge_selected_product(first, second) == second
    assert merge_selected_product(second, None) is None
