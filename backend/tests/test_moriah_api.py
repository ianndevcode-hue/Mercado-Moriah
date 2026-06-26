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


# ---------------- Categories (REAL PDV) ----------------
def test_categories_returns_pdv_real(api_client, base_url):
    r = api_client.get(f"{base_url}/api/categories")
    assert r.status_code == 200
    d = r.json()
    assert d.get("source") == "pdv", f"Expected source=pdv, got {d.get('source')}"
    assert len(d["data"]) >= 10, f"Expected at least 10 real categories, got {len(d['data'])}"
    names = {c["name"] for c in d["data"]}
    # Categories that must be present (real ones from PDV LEGAL filial 38429)
    expected = {"Agua", "Cerveja", "Chocolates", "Higiene Pessoal",
                "Limpeza", "Mercearia Doce", "Mercearia Salgada",
                "Queijos", "Refrigerante"}
    missing = expected - names
    assert not missing, f"Missing real categories: {missing}"
    # All categories must have numeric id (PDV codigo)
    assert all(c["id"].isdigit() for c in d["data"])


# ---------------- Products (REAL PDV) ----------------
def test_products_returns_pdv_real(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products")
    assert r.status_code == 200
    d = r.json()
    assert d.get("source") == "pdv", f"Expected source=pdv, got {d.get('source')}"
    assert d.get("total", len(d["data"])) >= 15, f"Expected ~18 real products, got {d.get('total')}"
    products = d["data"]
    # Every product must have a non-zero regular_price and a pdv_product_id matching numeric code
    for p in products:
        assert p["regular_price"] > 0, f"Product {p['name']} has price 0"
        assert p["pdv_product_id"].isdigit(), f"pdv_product_id should be numeric, got {p['pdv_product_id']}"
        assert p["name"], "Product must have name"
    # Look for a couple of known real PDV product names (substring match)
    names_concat = " | ".join(p["name"].upper() for p in products)
    assert "ELIMINADO ODORES CARINHO DE MIAU" in names_concat or "LIMPADOR" in names_concat


def test_products_filter_by_pdv_category(api_client, base_url):
    # Agua = 445506
    r = api_client.get(f"{base_url}/api/products", params={"category_id": "445506"})
    assert r.status_code == 200
    d = r.json()
    # If there are Agua products with price, they all must be in category 445506
    for p in d["data"]:
        assert str(p["category_id"]) == "445506", f"Product {p['name']} not in Agua category"


def test_products_search_limpador(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products", params={"q": "limpador"})
    assert r.status_code == 200
    d = r.json()
    assert d.get("source") == "pdv"
    assert len(d["data"]) >= 1
    assert all("limpador" in p["name"].lower() or (p.get("brand") and "limpador" in p["brand"].lower())
               for p in d["data"])


def test_club_validate_zeros_safe(api_client, base_url):
    """CPF 00000000000 should not crash — must return club_active=false."""
    r = api_client.post(f"{base_url}/api/club/validate", json={"cpf": "00000000000"})
    assert r.status_code == 200
    d = r.json()
    assert d.get("club_active") is False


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
