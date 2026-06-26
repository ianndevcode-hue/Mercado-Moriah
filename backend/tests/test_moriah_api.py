"""Moriah backend API tests (catalog, customers, orders, promotions, webhook)."""
import uuid
import pytest


# ---------------- Health ----------------
def test_health(api_client, base_url):
    r = api_client.get(f"{base_url}/api/health")
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "ok"
    assert d["pdv_configured"] is True


# ---------------- Categories ----------------
def test_categories_returns_8_mock(api_client, base_url):
    r = api_client.get(f"{base_url}/api/categories")
    assert r.status_code == 200
    d = r.json()
    assert d.get("source") == "mock"
    assert len(d["data"]) == 8
    names = {c["id"] for c in d["data"]}
    assert {"hortifruti", "acougue", "padaria"} <= names


# ---------------- Products ----------------
def test_products_returns_22(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products")
    assert r.status_code == 200
    d = r.json()
    assert len(d["data"]) == 22
    with_club = [p for p in d["data"] if p.get("club_price")]
    assert len(with_club) > 5


def test_products_filter_hortifruti(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products", params={"category_id": "hortifruti"})
    assert r.status_code == 200
    d = r.json()
    assert len(d["data"]) == 4
    assert all(p["category_id"] == "hortifruti" for p in d["data"])


def test_products_search_banana(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products", params={"q": "banana"})
    assert r.status_code == 200
    d = r.json()
    assert len(d["data"]) == 1
    assert "Banana" in d["data"][0]["name"]


# ---------------- Club ----------------
def test_club_validate_ok(api_client, base_url):
    r = api_client.post(f"{base_url}/api/club/validate", json={"cpf": "12345678909"})
    assert r.status_code == 200
    d = r.json()
    assert "club_active" in d


def test_club_validate_missing_cpf(api_client, base_url):
    r = api_client.post(f"{base_url}/api/club/validate", json={})
    assert r.status_code == 400


# ---------------- Customers ----------------
@pytest.fixture(scope="module")
def test_cpf():
    # Random-ish 11-digit CPF for the run
    return f"{uuid.uuid4().int}"[:11]


def test_create_customer(api_client, base_url, test_cpf):
    payload = {
        "name": "TEST_Cliente Moriah",
        "cpf": test_cpf,
        "email": "test_moriah@example.com",
        "phone": "11999998888",
        "accepted_club_terms": True,
    }
    r = api_client.post(f"{base_url}/api/customers", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["id"]
    assert d["cpf"] == test_cpf
    assert d["club_active"] is True
    assert d["accepted_club_terms"] is True


# ---------------- Orders ----------------
def test_create_order_persists(api_client, base_url, test_cpf):
    items = [
        {"pdv_product_id": "10001", "quantity": 2, "regular_unit_price": 6.99, "club_unit_price": 5.49},
        {"pdv_product_id": "20001", "quantity": 1, "regular_unit_price": 79.90, "club_unit_price": 69.90},
    ]
    r = api_client.post(f"{base_url}/api/orders", json={
        "customer_cpf": test_cpf,
        "delivery_type": "delivery",
        "payment_method": "pix",
        "items": items,
    })
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["external_order_id"].startswith("MORIAH-")
    assert d["subtotal"] == pytest.approx(6.99 * 2 + 79.90, abs=0.02)
    # club_discount should be > 0 only if is_club_member
    assert d["club_discount"] >= 0
    assert d["total"] == pytest.approx(d["subtotal"] - d["club_discount"], abs=0.02)
    assert len(d["items"]) == 2

    # GET to verify persistence
    r2 = api_client.get(f"{base_url}/api/orders", params={"cpf": test_cpf})
    assert r2.status_code == 200
    orders = r2.json()["data"]
    assert any(o["external_order_id"] == d["external_order_id"] for o in orders)


def test_list_orders(api_client, base_url):
    r = api_client.get(f"{base_url}/api/orders")
    assert r.status_code == 200
    assert "data" in r.json()


def test_create_order_empty_items(api_client, base_url):
    r = api_client.post(f"{base_url}/api/orders", json={
        "delivery_type": "delivery", "payment_method": "pix", "items": []
    })
    assert r.status_code == 400


# ---------------- Promotions (admin) ----------------
def test_upsert_promotion_requires_admin(api_client, base_url):
    body = {
        "id": "test-1",
        "title": "TEST_Promo",
        "start_date": "2026-01-01T00:00:00Z",
        "end_date": "2026-12-31T00:00:00Z",
    }
    # No header -> 401
    r = api_client.put(f"{base_url}/api/promotions/test-1", json=body)
    assert r.status_code == 401

    # With header -> 200
    r = api_client.put(
        f"{base_url}/api/promotions/test-1",
        json=body,
        headers={"X-Admin-Key": "moriah-admin-secret-change-me"},
    )
    assert r.status_code == 200
    assert r.json()["title"] == "TEST_Promo"


# ---------------- Webhook ----------------
def test_webhook_requires_token(api_client, base_url):
    r = api_client.post(f"{base_url}/api/webhooks/pdvlegal", json={"produtos": []})
    assert r.status_code == 401

    r = api_client.post(
        f"{base_url}/api/webhooks/pdvlegal",
        json={"produtos": [1, 2], "precos": [1], "estoque": [], "vendas": []},
        headers={"X-Webhook-Token": "moriah-webhook-secret-change-me"},
    )
    assert r.status_code == 200
    d = r.json()
    assert d["received"] is True
    assert d["summary"]["produtos"] == 2
