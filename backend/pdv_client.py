"""Cliente PDV LEGAL (Tablet Cloud) com cache de token OAuth2 ROPC.

ATENÇÃO: As rotas reais da API NÃO usam prefixo `/v1/` (era erro na doc Flutter).
Documentação oficial: https://api.tabletcloud.com.br/help

Token expira em ~12h, é renovado automaticamente. Em 401, força refresh e repete.
"""
from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Optional

import httpx

from pdv_config import config

logger = logging.getLogger("pdv")

# ---------------- Token service ----------------
_token_cache: Optional[dict] = None  # {"access_token": str, "expires_at": float}
_token_lock = asyncio.Lock()
SAFETY_MARGIN = 5 * 60  # 5 min


async def _request_new_token() -> str:
    if not config.pdv_configured:
        raise RuntimeError("PDV LEGAL não configurado.")
    url = f"{config.pdv_base_url}/token"
    data = {
        "grant_type": "password",
        "client_id": config.pdv_client_id,
        "client_secret": config.pdv_client_secret,
        "username": config.pdv_username,
        "password": config.pdv_password,
    }
    async with httpx.AsyncClient(timeout=20.0) as cli:
        r = await cli.post(
            url,
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        r.raise_for_status()
        body = r.json()
    expires_in = int(body.get("expires_in") or 6 * 60 * 60)
    global _token_cache
    _token_cache = {
        "access_token": body["access_token"],
        "expires_at": time.time() + expires_in,
    }
    logger.info("PDV LEGAL token obtido (exp=%ss)", expires_in)
    return _token_cache["access_token"]


async def get_token() -> str:
    global _token_cache
    if _token_cache and time.time() < _token_cache["expires_at"] - SAFETY_MARGIN:
        return _token_cache["access_token"]
    async with _token_lock:
        if _token_cache and time.time() < _token_cache["expires_at"] - SAFETY_MARGIN:
            return _token_cache["access_token"]
        return await _request_new_token()


async def refresh_token() -> str:
    global _token_cache
    _token_cache = None
    return await get_token()


# ---------------- Rotas reais (sem prefixo /v1) ----------------
class PdvRoutes:
    # Catálogo
    produtos = "/produtos/get"
    produto_por_id = staticmethod(lambda cod: f"/produtos/get/{cod}")
    produtos_lista_resumida = staticmethod(lambda pag: f"/produtos/getlistaresumida/{pag}")
    produtos_save = "/produtos/save"
    grupo_produtos = "/grupoprodutos/get"

    # Tabela de preços por filial
    tabela_preco = staticmethod(lambda filial: f"/tabelapreco/get/{filial}")
    tabela_preco_produto = staticmethod(lambda filial, cod: f"/tabelapreco/get/{filial}/{cod}")

    # Estoque
    estoque_por_filial = staticmethod(lambda filial: f"/estoque/get/{filial}")
    estoque_produto = staticmethod(lambda filial, codvenda: f"/estoque/get/{filial}/{codvenda}")

    # Clientes
    cliente_get = "/cliente/get"
    cliente_por_id = staticmethod(lambda cod: f"/cliente/get/{cod}")
    cliente_busca_rapida = staticmethod(lambda busca: f"/cliente/buscarapida/{busca}")
    cliente_save = "/cliente/save"
    cliente_update = "/cliente/update"

    # Vendas (via Cupom)
    cupom_save = "/cupom/save"

    # Integração de pedido com PDV
    integrador_save_pedido = "/integrador/savePedido"
    integrador_get = staticmethod(lambda identifier: f"/integrador/get/{identifier}")

    # Promoções
    promocoes = staticmethod(lambda filial: f"/promocoes/get/{filial}")

    # Outros
    filial = "/filial/get"
    pontovenda = "/pontovenda/get"
    tools_changes = staticmethod(lambda filial, data: f"/tools/changes/{filial}/{data}")


# ---------------- HTTP wrapper ----------------
async def _request(method: str, path: str, *, params=None, json=None, retried=False) -> Any:
    token = await get_token()
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    url = f"{config.pdv_base_url}{path}"
    async with httpx.AsyncClient(timeout=30.0) as cli:
        r = await cli.request(method, url, params=params, json=json, headers=headers)
    if r.status_code == 401 and not retried:
        await refresh_token()
        return await _request(method, path, params=params, json=json, retried=True)
    r.raise_for_status()
    if not r.content:
        return None
    try:
        return r.json()
    except Exception:
        return None


async def pdv_get(path: str, params: Optional[dict] = None) -> Any:
    return await _request("GET", path, params=params)


async def pdv_post(path: str, data: Optional[dict] = None) -> Any:
    return await _request("POST", path, json=data)


async def pdv_put(path: str, data: Optional[dict] = None) -> Any:
    return await _request("PUT", path, json=data)
