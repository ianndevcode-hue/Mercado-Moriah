"""Iteration 4 tests:
- Sync ALL 39 PDV products (incl. no-price)
- Sync ALL 13 categories with product_count
- NF-e XML parse/save + blind conferência
- Multi-supplier quotations with public-link-per-supplier
- /api/products/by-ean/{ean}
"""
import os
import pytest
import requests

BASE = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://payment-portal-419.preview.emergentagent.com").rstrip("/")
ADMIN_EMAIL = "admin@moriahmercado.com"
ADMIN_PASSWORD = "Moriah@2026"

XML_NFE = """<?xml version='1.0'?><nfeProc xmlns='http://www.portalfiscal.inf.br/nfe'><NFe><infNFe Id='NFe35260512345678901234550010000001231234567890' versao='4.00'><ide><nNF>123</nNF><serie>1</serie><dhEmi>2026-06-26T10:00:00-03:00</dhEmi></ide><emit><CNPJ>12345678000190</CNPJ><xNome>FORNECEDOR TESTE LTDA</xNome></emit><det nItem='1'><prod><cProd>10001</cProd><cEAN>7891000123456</cEAN><xProd>REFRIGERANTE COCA COLA 2L FARDO 6X2L</xProd><NCM>22021000</NCM><CFOP>5102</CFOP><uCom>FD</uCom><qCom>10</qCom><vUnCom>50.00</vUnCom><vProd>500.00</vProd><cEANTrib>7891000123457</cEANTrib><uTrib>UN</uTrib><qTrib>60</qTrib><vUnTrib>8.33</vUnTrib></prod><imposto/></det><total><ICMSTot><vNF>500.00</vNF><vProd>500.00</vProd><vDesc>0</vDesc></ICMSTot></total></infNFe></NFe></nfeProc>"""


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE}/api/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


# ============ Catálogo (PDV sync) ============
class TestCatalog:
    def test_products_include_no_price_default(self):
        r = requests.get(f"{BASE}/api/products", timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body["source"] == "pdv"
        # All products from PDV (39)
        assert body["total"] >= 30, f"Expected ~39 products got {body['total']}"

    def test_products_with_price_only(self):
        r = requests.get(f"{BASE}/api/products?include_no_price=false", timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body["source"] == "pdv"
        assert all(p["regular_price"] > 0 for p in body["data"])
        # Should be less than full list
        full = requests.get(f"{BASE}/api/products", timeout=30).json()
        assert body["total"] < full["total"]

    def test_categories_all_with_count(self):
        r = requests.get(f"{BASE}/api/categories", timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body["source"] == "pdv"
        cats = body["data"]
        assert len(cats) >= 10
        # product_count exists on all
        assert all("product_count" in c for c in cats)


# ============ EAN lookup ============
class TestEan:
    def test_by_ean_resolves_real_product(self):
        # pick first PDV product with EAN
        prods = requests.get(f"{BASE}/api/products", timeout=30).json()["data"]
        target = next((p for p in prods if p.get("ean")), None)
        if not target:
            pytest.skip("No EAN in products")
        r = requests.get(f"{BASE}/api/products/by-ean/{target['ean']}", timeout=15)
        assert r.status_code == 200
        body = r.json()
        assert body["type"] in ("padrao", "balanca")
        assert body["data"]["id"] == target["id"]

    def test_by_ean_unknown_404(self):
        r = requests.get(f"{BASE}/api/products/by-ean/0000000000000", timeout=15)
        assert r.status_code == 404


# ============ NF-e Recebimento ============
class TestRecebimento:
    def test_xml_parse_ok_detects_fardo(self, admin_headers):
        r = requests.post(f"{BASE}/api/admin/recebimento/xml/parse",
                          json={"xml": XML_NFE}, headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "header" in body and "itens" in body
        assert body["total_itens"] == 1
        assert body["header"]["numero"] == "123"
        assert body["header"]["cnpj_emit"] == "12345678000190"
        item = body["itens"][0]
        assert item["un_com"] == "FD"
        assert item["fator_conversao"] == 6.0
        assert item["tipo_embalagem"] == "fardo"
        assert item["qtd_unidades_total"] == 60

    def test_xml_parse_invalid_400(self, admin_headers):
        r = requests.post(f"{BASE}/api/admin/recebimento/xml/parse",
                          json={"xml": "<not><valid"}, headers=admin_headers, timeout=15)
        assert r.status_code == 400

    def test_recv_save_list_conferir_flow(self, admin_headers):
        # 1. parse
        parsed = requests.post(f"{BASE}/api/admin/recebimento/xml/parse",
                               json={"xml": XML_NFE}, headers=admin_headers, timeout=15).json()
        # 2. save
        saved = requests.post(f"{BASE}/api/admin/recebimento/xml/save",
                              json={"parsed": parsed}, headers=admin_headers, timeout=15)
        assert saved.status_code == 200
        recv = saved.json()
        rid = recv["id"]
        assert recv["status"] == "aguardando_conferencia"

        # 3. list contains it
        lst = requests.get(f"{BASE}/api/admin/recebimento", headers=admin_headers, timeout=15).json()
        assert any(d["id"] == rid for d in lst["data"])

        # 4. conferir with exact match
        item = parsed["itens"][0]
        confer_body = {
            "conferente": "TEST_user",
            "conferido": [{
                "codigo": item.get("codigo_fornec"),
                "ean": item.get("ean_com"),
                "descricao": item.get("descricao"),
                "qtd": item.get("qtd_unidades_total"),
            }],
        }
        rep = requests.post(f"{BASE}/api/admin/recebimento/{rid}/conferir",
                            json=confer_body, headers=admin_headers, timeout=15)
        assert rep.status_code == 200
        r = rep.json()
        assert "resumo" in r
        assert r["resumo"]["acertos_pct"] >= 0
        assert "divergentes" in r and "faltando" in r and "nao_esperados" in r


# ============ Cotações ============
class TestCotacoes:
    def test_create_list_compare_and_public_flow(self, admin_headers):
        payload = {
            "title": "TEST_cotacao_iter4",
            "description": "Teste automatizado",
            "items": [
                {"pdv_product_id": "1", "name": "Coca 2L", "quantidade": 10, "unidade": "un"},
                {"pdv_product_id": "2", "name": "Arroz 5kg", "quantidade": 5, "unidade": "un"},
            ],
            "supplier_ids": ["S1", "S2"],
            "supplier_names": ["Fornecedor A", "Fornecedor B"],
        }
        r = requests.post(f"{BASE}/api/admin/cotacoes", json=payload, headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        doc = r.json()
        cid = doc["id"]
        assert len(doc["suppliers"]) == 2
        assert all(s["token"] for s in doc["suppliers"])
        tokens = [s["token"] for s in doc["suppliers"]]
        assert tokens[0] != tokens[1]

        # list
        lst = requests.get(f"{BASE}/api/admin/cotacoes", headers=admin_headers, timeout=15).json()
        assert any(d["id"] == cid for d in lst["data"])

        # detail
        det = requests.get(f"{BASE}/api/admin/cotacoes/{cid}", headers=admin_headers, timeout=15)
        assert det.status_code == 200
        assert det.json()["title"] == payload["title"]

        # PUBLIC GET (no auth)
        tok = tokens[0]
        pub = requests.get(f"{BASE}/api/cotacao/{tok}", timeout=15)
        assert pub.status_code == 200
        pbody = pub.json()
        assert pbody["id"] == cid
        assert pbody["supplier"]["name"] == "Fornecedor A"
        assert pbody["already_submitted"] is False

        # Invalid token => 404
        bad = requests.get(f"{BASE}/api/cotacao/invalid-token-xyz", timeout=15)
        assert bad.status_code == 404

        # Submit responses (no auth)
        sub = requests.post(f"{BASE}/api/cotacao/{tok}", json={
            "responses": [
                {"product_id": "1", "unit_price": 9.5, "brand_offered": "Coca"},
                {"product_id": "2", "unit_price": 28.0},
            ],
            "contact_name": "Vendedor A",
            "contact_phone": "11999999999",
        }, timeout=15)
        assert sub.status_code == 200
        assert sub.json()["ok"] is True

        # Supplier B answers slightly different
        requests.post(f"{BASE}/api/cotacao/{tokens[1]}", json={
            "responses": [
                {"product_id": "1", "unit_price": 10.0},
                {"product_id": "2", "unit_price": 25.5},
            ],
        }, timeout=15)

        # GET public after submit shows already_submitted=true
        again = requests.get(f"{BASE}/api/cotacao/{tok}", timeout=15).json()
        assert again["already_submitted"] is True

        # comparar
        cmp_ = requests.get(f"{BASE}/api/admin/cotacoes/{cid}/comparar", headers=admin_headers, timeout=15)
        assert cmp_.status_code == 200
        cbody = cmp_.json()
        assert len(cbody["items"]) == 2
        row1 = cbody["items"][0]
        assert "prices" in row1 and "best" in row1
        # Best for product 1 should be Fornecedor A (9.5 < 10.0)
        assert row1["best"]["supplier"] == "Fornecedor A"
        # product 2 best should be Fornecedor B (25.5 < 28.0)
        row2 = cbody["items"][1]
        assert row2["best"]["supplier"] == "Fornecedor B"
        # suppliers_summary
        sums = {s["name"]: s for s in cbody["suppliers_summary"]}
        assert sums["Fornecedor A"]["submitted"] is True
        assert sums["Fornecedor A"]["items_quoted"] == 2
