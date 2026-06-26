"""Iteration 5 tests:
- NEW endpoint POST /api/admin/recebimento/{id}/decisoes (individual/conjunto per item).
- Recalculates qtd_unidades_total according to decisao.
- Updates recebimento.status -> 'decisoes_aplicadas'.
- Auth required (401), invalid id (404).
- Conferência after decisao=conjunto must validate the recalculated quantity.
"""
import os
import pytest
import requests

BASE = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://payment-portal-419.preview.emergentagent.com").rstrip("/")
ADMIN_EMAIL = "admin@moriahmercado.com"
ADMIN_PASSWORD = "Moriah@2026"

# XML com 2 itens: 1 FARDO qty=10 fator=6 (60 un), 1 INDIVIDUAL qty=24
XML_ITER5 = """<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
<NFe><infNFe Id="NFe35200612345678901234567890123456789012345678">
  <ide><nNF>12345</nNF><serie>1</serie><dhEmi>2025-06-15T10:30:00-03:00</dhEmi></ide>
  <emit><CNPJ>12345678000190</CNPJ><xNome>FORN TESTE</xNome></emit>
  <det nItem="1"><prod><cProd>F001</cProd><xProd>REFRI 2L FARDO 6X</xProd>
    <NCM>22021000</NCM><CFOP>5102</CFOP>
    <uCom>FD</uCom><qCom>10</qCom><vUnCom>30</vUnCom><vProd>300</vProd>
    <cEAN>7891234567890</cEAN>
    <uTrib>UN</uTrib><qTrib>60</qTrib><vUnTrib>5</vUnTrib></prod></det>
  <det nItem="2"><prod><cProd>I001</cProd><xProd>BISCOITO 140G</xProd>
    <NCM>19053100</NCM><CFOP>5102</CFOP>
    <uCom>UN</uCom><qCom>24</qCom><vUnCom>2.5</vUnCom><vProd>60</vProd>
    <cEAN>7891234567891</cEAN>
    <uTrib>UN</uTrib><qTrib>24</qTrib><vUnTrib>2.5</vUnTrib></prod></det>
  <total><ICMSTot><vProd>360</vProd><vNF>360</vNF><vDesc>0</vDesc></ICMSTot></total>
</infNFe></NFe></nfeProc>"""


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE}/api/admin/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def parsed_and_saved(admin_token):
    """Cria UM recebimento (parse+save) que será usado pelos testes."""
    h = {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}
    parsed = requests.post(f"{BASE}/api/admin/recebimento/xml/parse",
                           json={"xml": XML_ITER5}, headers=h, timeout=15).json()
    saved = requests.post(f"{BASE}/api/admin/recebimento/xml/save",
                          json={"parsed": parsed}, headers=h, timeout=15).json()
    return {"parsed": parsed, "recv": saved}


class TestDecisoesEndpoint:
    """POST /api/admin/recebimento/{id}/decisoes — NOVO na iteração 5."""

    def test_decisoes_endpoint_recalcula_qtd(self, admin_headers, parsed_and_saved):
        recv = parsed_and_saved["recv"]
        parsed = parsed_and_saved["parsed"]
        rid = recv["id"]
        assert len(parsed["itens"]) == 2

        # Identifica chaves (codigo) que o endpoint usa para indexar
        def key_of(it):
            return (
                (it.get("pdv_match") or {}).get("codigo")
                or it.get("codigo_fornec")
                or it.get("ean_com")
                or ""
            )

        k_fardo = key_of(parsed["itens"][0])
        k_indiv = key_of(parsed["itens"][1])
        assert k_fardo and k_indiv

        body = {
            "decisoes": [
                {"codigo": k_fardo, "decisao": "conjunto",
                 "unidades_por_fardo": 6, "vende_em": "unidade", "estoca_em": "fardo"},
                {"codigo": k_indiv, "decisao": "individual",
                 "unidades_por_fardo": 1, "vende_em": "unidade", "estoca_em": "unidade"},
            ]
        }
        r = requests.post(f"{BASE}/api/admin/recebimento/{rid}/decisoes",
                          json=body, headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        resp = r.json()
        assert resp["ok"] is True
        assert resp["total"] == 2
        itens = resp["itens"]

        # Mapear de volta por chave
        by_key = {key_of(i): i for i in itens}
        fardo_item = by_key[k_fardo]
        indiv_item = by_key[k_indiv]

        assert fardo_item["decisao_embalagem"] == "conjunto"
        assert fardo_item["unidades_por_fardo"] == 6
        # qtd_com=10 * upf=6 = 60
        assert float(fardo_item["qtd_unidades_total"]) == 60.0

        assert indiv_item["decisao_embalagem"] == "individual"
        # decisao individual => unidades_por_fardo forçado para 1
        assert indiv_item["unidades_por_fardo"] == 1
        # qtd_com=24 => qtd_unidades_total=24
        assert float(indiv_item["qtd_unidades_total"]) == 24.0

    def test_recv_status_decisoes_aplicadas(self, admin_headers, parsed_and_saved):
        rid = parsed_and_saved["recv"]["id"]
        r = requests.get(f"{BASE}/api/admin/recebimento/{rid}",
                         headers=admin_headers, timeout=15)
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "decisoes_aplicadas"

    def test_decisoes_sem_auth_retorna_401(self, parsed_and_saved):
        rid = parsed_and_saved["recv"]["id"]
        r = requests.post(f"{BASE}/api/admin/recebimento/{rid}/decisoes",
                          json={"decisoes": []}, timeout=15)
        # Sem Authorization header => 401 (require_admin)
        assert r.status_code in (401, 403), f"Expected 401/403 got {r.status_code}"

    def test_decisoes_id_invalido_retorna_404(self, admin_headers):
        r = requests.post(f"{BASE}/api/admin/recebimento/id-que-nao-existe-xyz/decisoes",
                          json={"decisoes": []}, headers=admin_headers, timeout=15)
        assert r.status_code == 404


class TestConferenciaAposDecisoes:
    """Após aplicar conjunto upf=6 em item qtd_com=10 (esperado=60),
    a conferência deve comparar contra 60 unidades."""

    def test_conferir_qtd_exata_apos_conjunto(self, admin_headers, parsed_and_saved):
        rid = parsed_and_saved["recv"]["id"]
        parsed = parsed_and_saved["parsed"]
        item_fardo = parsed["itens"][0]
        item_indiv = parsed["itens"][1]

        conferido = [
            {
                "codigo": (item_fardo.get("pdv_match") or {}).get("codigo")
                or item_fardo.get("codigo_fornec") or item_fardo.get("ean_com"),
                "ean": item_fardo.get("ean_com"),
                "descricao": item_fardo.get("descricao"),
                "qtd": 60,  # bate exato com fardo*upf
            },
            {
                "codigo": (item_indiv.get("pdv_match") or {}).get("codigo")
                or item_indiv.get("codigo_fornec") or item_indiv.get("ean_com"),
                "ean": item_indiv.get("ean_com"),
                "descricao": item_indiv.get("descricao"),
                "qtd": 24,
            },
        ]
        r = requests.post(f"{BASE}/api/admin/recebimento/{rid}/conferir",
                          json={"conferente": "TEST_iter5", "conferido": conferido},
                          headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        rep = r.json()
        # Tudo bate => ok==2, divergentes vazio, faltando vazio
        assert rep["resumo"]["ok"] == 2, rep
        assert rep["resumo"]["divergentes"] == 0, rep
        assert rep["resumo"]["faltando"] == 0, rep

    def test_conferir_qtd_divergente_apos_conjunto(self, admin_headers, parsed_and_saved):
        """Recria um novo recebimento, aplica conjunto e confere com qtd errada (55 ao invés de 60)."""
        # Setup novo recebimento para isolar
        parsed = requests.post(f"{BASE}/api/admin/recebimento/xml/parse",
                               json={"xml": XML_ITER5}, headers=admin_headers, timeout=15).json()
        recv = requests.post(f"{BASE}/api/admin/recebimento/xml/save",
                             json={"parsed": parsed}, headers=admin_headers, timeout=15).json()
        rid = recv["id"]

        def key_of(it):
            return (
                (it.get("pdv_match") or {}).get("codigo")
                or it.get("codigo_fornec")
                or it.get("ean_com")
                or ""
            )

        k_fardo = key_of(parsed["itens"][0])
        k_indiv = key_of(parsed["itens"][1])
        requests.post(f"{BASE}/api/admin/recebimento/{rid}/decisoes",
                      json={"decisoes": [
                          {"codigo": k_fardo, "decisao": "conjunto",
                           "unidades_por_fardo": 6, "vende_em": "unidade", "estoca_em": "fardo"},
                          {"codigo": k_indiv, "decisao": "individual",
                           "unidades_por_fardo": 1, "vende_em": "unidade", "estoca_em": "unidade"},
                      ]}, headers=admin_headers, timeout=15)

        item_fardo = parsed["itens"][0]
        item_indiv = parsed["itens"][1]
        conferido = [
            {
                "codigo": k_fardo,
                "ean": item_fardo.get("ean_com"),
                "descricao": item_fardo.get("descricao"),
                "qtd": 55,  # 5 a menos -> divergente
            },
            {
                "codigo": k_indiv,
                "ean": item_indiv.get("ean_com"),
                "descricao": item_indiv.get("descricao"),
                "qtd": 24,
            },
        ]
        r = requests.post(f"{BASE}/api/admin/recebimento/{rid}/conferir",
                          json={"conferente": "TEST_iter5_div", "conferido": conferido},
                          headers=admin_headers, timeout=15)
        assert r.status_code == 200, r.text
        rep = r.json()
        assert rep["resumo"]["divergentes"] == 1, rep
        # Encontra o item divergente do fardo
        div = rep.get("divergentes") or []
        assert len(div) >= 1
        # diferenca esperado-conferido = 60-55 = 5 (sinal pode variar conforme nfe_parser)
        d0 = div[0]
        assert abs(float(d0.get("diferenca", 0))) == 5.0, d0
