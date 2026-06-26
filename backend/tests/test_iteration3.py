"""Iteration 3 — Moriah Mercado backend tests.

Covers:
- /api/health (pdv_configured, pdv_base_url)
- /api/products, /api/categories (source=pdv with reais)
- /api/web/club-signup, /api/web/store-info (site institucional)
- /api/admin/login, /api/admin/me (JWT)
- /api/admin/dashboard
- /api/admin/pdv/{produtos,grupos,classes,clientes,fornecedores,tabela_preco,filiais}
- /api/admin/leads, /api/admin/sync
"""
import os
import uuid
import pytest

ADMIN_EMAIL = "admin@moriahmercado.com"
ADMIN_PASSWORD = "Moriah@2026"


# --------------- Health ---------------
def test_health_pdv_configured(api_client, base_url):
    r = api_client.get(f"{base_url}/api/health")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("pdv_configured") is True
    assert d.get("pdv_base_url") == "https://api.pdvlegal.com.br"


# --------------- Catalog public ---------------
def test_products_source_pdv_18(api_client, base_url):
    r = api_client.get(f"{base_url}/api/products")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("source") == "pdv"
    assert len(d["data"]) >= 15, f"Expected ~18 produtos com preço, got {len(d['data'])}"


def test_categories_source_pdv(api_client, base_url):
    r = api_client.get(f"{base_url}/api/categories")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("source") == "pdv"
    # only_with_products default True -> filtra categorias sem produtos
    assert len(d["data"]) >= 1


# --------------- Web (Site Institucional) ---------------
@pytest.fixture(scope="module")
def lead_email():
    return f"TEST_lead_{uuid.uuid4().hex[:8]}@example.com"


def test_web_store_info(api_client, base_url):
    r = api_client.get(f"{base_url}/api/web/store-info")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("name") == "Moriah Mercado"
    for k in ("city", "state", "address", "phone", "email", "hours"):
        assert k in d


def test_web_club_signup(api_client, base_url, lead_email):
    payload = {
        "name": "TEST_Lead Moriah",
        "email": lead_email,
        "phone": "11999998888",
        "cpf": "11122233344",
        "consent": True,
    }
    r = api_client.post(f"{base_url}/api/web/club-signup", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("ok") is True


# --------------- Admin Auth ---------------
@pytest.fixture(scope="module")
def admin_token(base_url):
    import requests
    r = requests.post(
        f"{base_url}/api/admin/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=30,
    )
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    return r.json()["token"]


def test_admin_login_ok(api_client, base_url):
    r = api_client.post(
        f"{base_url}/api/admin/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert r.status_code == 200, r.text
    d = r.json()
    assert "token" in d
    assert d.get("email", "").lower() == ADMIN_EMAIL.lower()


def test_admin_login_wrong_password(api_client, base_url):
    r = api_client.post(
        f"{base_url}/api/admin/login",
        json={"email": ADMIN_EMAIL, "password": "wrong"},
    )
    assert r.status_code == 401


def test_admin_me_no_token(api_client, base_url):
    r = api_client.get(f"{base_url}/api/admin/me")
    assert r.status_code == 401


def test_admin_me_with_token(api_client, base_url, admin_token):
    r = api_client.get(
        f"{base_url}/api/admin/me",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("email", "").lower() == ADMIN_EMAIL.lower()
    assert d.get("role") == "admin"


# --------------- Admin Dashboard ---------------
def test_admin_dashboard(api_client, base_url, admin_token):
    r = api_client.get(
        f"{base_url}/api/admin/dashboard",
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=60,
    )
    assert r.status_code == 200, r.text
    d = r.json()
    assert "pdv" in d and "local" in d
    pdv = d["pdv"]
    assert pdv.get("products_total", 0) >= 30, f"Expected >=30 produtos, got {pdv}"
    assert pdv.get("categories", 0) >= 10
    assert pdv.get("suppliers", 0) >= 1
    assert "orders" in d["local"]
    assert "club_leads" in d["local"]


# --------------- Admin PDV passthrough ---------------
@pytest.mark.parametrize("entity,min_total", [
    ("produtos", 30),
    ("grupos", 10),
    ("classes", 1),
    ("fornecedores", 1),
    ("clientes", 0),
    ("filiais", 1),
])
def test_admin_pdv_list(api_client, base_url, admin_token, entity, min_total):
    r = api_client.get(
        f"{base_url}/api/admin/pdv/{entity}",
        params={"page": 1, "page_size": 50},
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=60,
    )
    assert r.status_code == 200, f"{entity}: {r.status_code} {r.text}"
    d = r.json()
    # API PDV: {data:[...], total_records, current_page, total_pages} ou similar
    data = d.get("data") if isinstance(d, dict) else d
    assert isinstance(data, list), f"{entity}: data must be list, got {type(data)}"
    assert len(data) >= min_total, f"{entity}: expected at least {min_total}, got {len(data)}"


def test_admin_pdv_tabela_preco(api_client, base_url, admin_token):
    r = api_client.get(
        f"{base_url}/api/admin/pdv/tabela_preco",
        params={"page": 1, "page_size": 100, "CodFilial": 38429},
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=60,
    )
    assert r.status_code == 200, r.text
    d = r.json()
    data = d.get("data") if isinstance(d, dict) else d
    assert isinstance(data, list)
    assert len(data) >= 15, f"Expected ~39 itens tabela_preco, got {len(data)}"


def test_admin_pdv_fornecedores_real(api_client, base_url, admin_token):
    r = api_client.get(
        f"{base_url}/api/admin/pdv/fornecedores",
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=60,
    )
    assert r.status_code == 200
    d = r.json()
    data = d.get("data") if isinstance(d, dict) else d
    nomes = " | ".join((f.get("nome") or f.get("razaoSocial") or "").upper() for f in data)
    # Pelo menos um dos fornecedores reais esperados
    assert any(x in nomes for x in ("NESTLE", "GODINHO", "FFRR", "GRESPAN", "ZARAGOZA")), \
        f"Fornecedores reais não encontrados: {nomes[:200]}"


# --------------- Admin leads (após signup acima) ---------------
def test_admin_leads_lists_signup(api_client, base_url, admin_token, lead_email):
    r = api_client.get(
        f"{base_url}/api/admin/leads",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r.status_code == 200, r.text
    d = r.json()
    assert "data" in d
    emails = {(x.get("email") or "").lower() for x in d["data"]}
    assert lead_email.lower() in emails, f"Lead {lead_email} não retornou em /api/admin/leads"


# --------------- Admin sync ---------------
def test_admin_sync(api_client, base_url, admin_token):
    r = api_client.post(
        f"{base_url}/api/admin/sync",
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=90,
    )
    assert r.status_code == 200, r.text
    d = r.json()
    for k in ("categories", "products_total", "products_with_price"):
        assert k in d, f"Faltando chave {k} em /api/admin/sync"
    assert d["products_total"] >= 30
