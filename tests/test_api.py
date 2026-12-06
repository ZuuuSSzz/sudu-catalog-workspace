from fastapi.testclient import TestClient

import api.main as api_main
from agent import build_agent
from api.main import app, _added_shortlist_lines, _merge_results

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model"]


def test_product_catalog_endpoint():
    response = client.get("/api/products")
    assert response.status_code == 200
    products = response.json()["products"]
    assert len(products) == 63
    assert {product["category"] for product in products}.__len__() == 10


def test_product_details_endpoint():
    response = client.get("/api/products/P-0018")
    assert response.status_code == 200
    product = response.json()["product"]
    assert product["id"] == "P-0018"
    assert "brass" in product["description"].lower()


def test_product_details_not_found():
    assert client.get("/api/products/P-9999").status_code == 404


def test_added_shortlist_lines():
    before = [{"id": "P-0017", "quantity": 2, "name": "Nylon gland"}]
    after = [
        {"id": "P-0017", "quantity": 5, "name": "Nylon gland"},
        {"id": "P-0018", "quantity": 3, "name": "Brass gland"},
    ]
    added = _added_shortlist_lines(before, after)
    assert [(item["id"], item["added_quantity"]) for item in added] == [
        ("P-0017", 3),
        ("P-0018", 3),
    ]
    assert _added_shortlist_lines(after, after) == []


def test_merge_results_combines_parallel_searches():
    payloads = [
        {"status": "selected", "results": [{"id": "P-0004", "name": "Hex Nut M12"}]},
        {
            "status": "needs_clarification",
            "results": [
                {"id": "P-0048", "name": "Safety Helmet"},
                {"id": "P-0004", "name": "Hex Nut M12"},
            ],
        },
    ]
    merged = _merge_results(payloads)
    assert [row["id"] for row in merged] == ["P-0004", "P-0048"]


def test_state_endpoint():
    previous = api_main._agent
    agent = build_agent(api_key="sk-test")
    api_main._agent = agent
    thread_id = "state-endpoint-test"
    agent.update_state(
        {"configurable": {"thread_id": thread_id}},
        {"shortlist": [{"id": "P-0018", "quantity": 2, "name": "Brass gland"}], "selected_product": "P-0018"},
    )
    try:
        response = client.get(f"/api/state?thread_id={thread_id}")
        assert response.status_code == 200
        body = response.json()
        assert body["shortlist"][0]["quantity"] == 2
        assert body["selected_product"] == "P-0018"
    finally:
        api_main._agent = previous


def test_shortlist_add_endpoint():
    previous = api_main._agent
    agent = build_agent(api_key="sk-test")
    api_main._agent = agent
    thread_id = "shortlist-add-test"
    try:
        response = client.post(
            "/api/shortlist/add",
            json={"thread_id": thread_id, "product_id": "P-0018", "quantity": 1},
        )
        assert response.status_code == 200
        assert response.json()["shortlist"][0]["quantity"] == 1
        assert response.json()["added_to_shortlist"][0]["added_quantity"] == 1

        response = client.post(
            "/api/shortlist/add",
            json={"thread_id": thread_id, "product_id": "P-0018", "quantity": 2},
        )
        assert response.status_code == 200
        assert response.json()["shortlist"][0]["quantity"] == 3
        assert response.json()["added_to_shortlist"][0]["added_quantity"] == 2

        response = client.post(
            "/api/shortlist/add",
            json={"thread_id": thread_id, "product_id": "P-9999", "quantity": 1},
        )
        assert response.status_code == 404
    finally:
        api_main._agent = previous


def test_shortlist_adjust_endpoint():
    previous = api_main._agent
    agent = build_agent(api_key="sk-test")
    api_main._agent = agent
    thread_id = "shortlist-adjust-test"
    config = {"configurable": {"thread_id": thread_id}}
    item = {
        "id": "P-0018",
        "code": "CBL-GLD-PG16-BR",
        "name": "Cable Gland PG16 (Brass/Nickel)",
        "category": "Cables & Wiring",
        "price": 1.55,
        "currency": "MYR",
        "uom": "PCS",
        "quantity": 2,
    }
    agent.update_state(config, {"shortlist": [item], "selected_product": "P-0018"})

    try:
        response = client.post(
            "/api/shortlist/adjust",
            json={"thread_id": thread_id, "product_id": "P-0018", "delta": 2},
        )
        assert response.status_code == 200
        assert response.json()["shortlist"][0]["quantity"] == 4

        response = client.post(
            "/api/shortlist/adjust",
            json={"thread_id": thread_id, "product_id": "P-0018", "delta": -1},
        )
        assert response.status_code == 200
        assert response.json()["shortlist"][0]["quantity"] == 3

        response = client.post(
            "/api/shortlist/adjust",
            json={"thread_id": thread_id, "product_id": "P-0018", "delta": -3},
        )
        assert response.status_code == 200
        assert response.json()["shortlist"] == []

        response = client.post(
            "/api/shortlist/adjust",
            json={"thread_id": thread_id, "product_id": "P-0018", "delta": 1},
        )
        assert response.status_code == 404
    finally:
        api_main._agent = previous
