"""Cliente PDV LEGAL (Tablet Cloud) com cache de token OAuth2 ROPC.

Token expira em ~6h, é renovado automaticamente. Em 401, força refresh e repete.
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


# ---------------- Rotas oficiais PDV LEGAL ----------------
class PdvRoutes:
    produtos = "/v1/produtos"
    grupo_produtos = "/v1/grupoprodutos"
    classes_produtos = "/v1/classesprodutos"
    tabela_preco = "/v1/tabelapreco"
    cliente = "/v1/cliente"
    promocoes = "/v1/promocoes"
    venda = "/v1/venda"
    filial = "/v1/filial"

    @staticmethod
    def cliente_busca_rapida(busca: str) -> str:
        return f"/v1/cliente/buscarapida/{busca}"

    @staticmethod
    def cliente_por_codigo(cod: str | int) -> str:
        return f"/v1/cliente/{cod}"

    @staticmethod
    def estoque_saldo(cod: str | int) -> str:
        return f"/v1/estoque/saldo/{cod}"

    @staticmethod
    def changes(cod_filial: str | int, data: str) -> str:
        return f"/v1/tools/changes/{cod_filial}/{data}"


# ---------------- HTTP wrapper ----------------
async def _request(method: str, path: str, *, params=None, json=None, retried=False) -> Any:
    token = await get_token()
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    url = f"{config.pdv_base_url}{path}"
    async with httpx.AsyncClient(timeout=25.0) as cli:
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
