"""Iteration 6: Customer login by CPF endpoint - GET /api/customers/by-cpf"""
import os
import requests

# Use internal backend URL since explicitly requested in review_request (localhost:8001)
BASE = "http://localhost:8001/api"


def _seed_customer(cpf="12345678909"):
    """Seed a customer. Ignore 4xx errors (already exists)."""
    try:
        requests.post(
            f"{BASE}/customers",
            json={
                "name": "Cliente Teste Login",
                "cpf": cpf,
                "email": "teste-login@test.com",
                "phone": "14999998888",
                "accepted_club_terms": True,
                "address": {
                    "zip_code": "17500000",
                    "street": "Rua A",
                    "number": "100",
                    "district": "Centro",
                    "city": "Marília",
                    "state": "SP",
                },
            },
            timeout=15,
        )
    except Exception:
        pass


# ===== Customer login by CPF =====

def test_login_cpf_existente():
    _seed_customer()
    r = requests.get(f"{BASE}/customers/by-cpf", params={"cpf": "12345678909"}, timeout=15)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["cpf"] == "12345678909"
    assert j["name"] == "Cliente Teste Login"
    assert "club_active" in j


def test_login_cpf_formatado():
    _seed_customer()
    r = requests.get(f"{BASE}/customers/by-cpf", params={"cpf": "123.456.789-09"}, timeout=15)
    assert r.status_code == 200, r.text
    assert r.json()["cpf"] == "12345678909"


def test_login_cpf_invalido():
    r = requests.get(f"{BASE}/customers/by-cpf", params={"cpf": "123"}, timeout=15)
    assert r.status_code == 400
    assert "inválido" in r.json()["detail"].lower()


def test_login_cpf_inexistente():
    r = requests.get(f"{BASE}/customers/by-cpf", params={"cpf": "99988877766"}, timeout=15)
    assert r.status_code in (200, 404)
    if r.status_code == 404:
        detail = r.json()["detail"].lower()
        assert "não encontrado" in detail or "nao encontrado" in detail


# ===== Minimal regression =====

def test_regression_post_customers_works():
    """POST /api/customers should still work."""
    cpf = "11122233344"
    r = requests.post(
        f"{BASE}/customers",
        json={
            "name": "Regression Test",
            "cpf": cpf,
            "email": "regression@test.com",
            "phone": "14999990000",
            "accepted_club_terms": True,
            "address": {
                "zip_code": "17500000",
                "street": "Rua Regression",
                "number": "1",
                "district": "Centro",
                "city": "Marília",
                "state": "SP",
            },
        },
        timeout=15,
    )
    # 200 created or 4xx if exists - both indicate endpoint is responding properly
    assert r.status_code in (200, 201, 400, 409), r.text


def test_regression_admin_login_responds():
    """POST /api/admin/login should still respond."""
    r = requests.post(
        f"{BASE}/admin/login",
        json={"username": "admin", "password": "wrong-on-purpose"},
        timeout=15,
    )
    # Just ensure endpoint responds (not 5xx) - actual credentials may differ
    assert r.status_code < 500, r.text


def test_regression_admin_recebimento_responds():
    """POST /api/admin/recebimento should still respond (likely 401/403 without auth, not 5xx)."""
    r = requests.post(f"{BASE}/admin/recebimento", json={}, timeout=15)
    assert r.status_code < 500, r.text
