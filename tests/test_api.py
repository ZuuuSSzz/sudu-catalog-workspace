from fastapi.testclient import TestClient

from api.main import app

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
