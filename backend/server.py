"""Moriah Mercado - Backend FastAPI.

Atua como intermediário seguro entre o app Expo e o PDV LEGAL / Tablet Cloud.
Credenciais (client_id/secret/usuario/senha) ficam SÓ aqui.
Quando o PDV não responde ou não está configurado, cai num modo MOCK
para que o app continue funcional durante o desenvolvimento.
"""
from __future__ import annotations

import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import FastAPI, APIRouter, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

from pdv_config import config
from pdv_client import PdvRoutes, pdv_get, pdv_post, pdv_put
from mock_data import MOCK_CATEGORIES, MOCK_PRODUCTS

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(name)s - %(message)s")
logger = logging.getLogger("moriah")

# ---------------- DB ----------------
mongo = AsyncIOMotorClient(config.mongo_url)
db = mongo[config.db_name]

# ---------------- App ----------------
app = FastAPI(title="Moriah Mercado API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.allowed_origins if "*" not in config.allowed_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
api = APIRouter(prefix="/api")

# ===================================================================
# MODELS
# ===================================================================
class Category(BaseModel):
    id: str
    name: str


class Product(BaseModel):
    id: str
    pdv_product_id: str
    sku: Optional[str] = None
    ean: Optional[str] = None
    name: str
    description: Optional[str] = ""
    brand: Optional[str] = None
    category_id: Optional[str] = None
    unit: str = "un"
    regular_price: float
    club_price: Optional[float] = None
    stock_quantity: int = 0
    active: bool = True
    image_url: Optional[str] = None


class CustomerAddress(BaseModel):
    zip_code: Optional[str] = ""
    street: Optional[str] = ""
    number: Optional[str] = ""
    complement: Optional[str] = None
    district: Optional[str] = ""
    city: Optional[str] = ""
    state: Optional[str] = ""
    reference: Optional[str] = None


class CustomerIn(BaseModel):
    name: str
    cpf: str
    email: str
    phone: str
    accepted_club_terms: bool = False
    address: Optional[CustomerAddress] = None


class Customer(BaseModel):
    id: str
    pdv_customer_id: Optional[str] = None
    name: str
    cpf: str
    email: str
    phone: str
    club_active: bool = False
    accepted_club_terms: bool = False
    address: Optional[CustomerAddress] = None


class OrderItemIn(BaseModel):
    pdv_product_id: str
    quantity: int
    regular_unit_price: float
    club_unit_price: float


class OrderIn(BaseModel):
    external_order_id: Optional[str] = None
    customer_pdv_id: Optional[str] = None
    customer_cpf: Optional[str] = None
    delivery_type: str = "delivery"
    payment_method: str = "pix"
    scheduled_slot: Optional[str] = None
    items: list[OrderItemIn]


class OrderItem(BaseModel):
    pdv_product_id: str
    name: Optional[str] = None
    quantity: int
    regular_unit_price: float
    club_unit_price: float
    discount_reason: Optional[str] = None


class Order(BaseModel):
    external_order_id: str
    pdv_sale_id: Optional[str] = None
    is_club_member: bool
    subtotal: float
    club_discount: float
    total: float
    status: str = "confirmed"
    delivery_type: str
    payment_method: str
    scheduled_slot: Optional[str] = None
    items: list[OrderItem]
    created_at: str


class ClubSettings(BaseModel):
    club_enabled: bool = True
    default_discount_percent: float = 5
    free_shipping_threshold: float = 150
    default_max_qty_per_item: int = 0
    default_limit_per_cpf: int = 0
    require_terms_acceptance: bool = True
    apply_discount_in_store: bool = True
    terms_summary: Optional[str] = None


class ClubPromotion(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    product_ids: list[str] = []
    category_ids: list[str] = []
    type: str = "percentual"
    value: float = 0
    buy_quantity: Optional[int] = None
    pay_quantity: Optional[int] = None
    min_quantity: int = 1
    max_quantity: Optional[int] = None
    limit_per_cpf: Optional[int] = None
    start_date: str
    end_date: str
    enabled_online: bool = True
    enabled_in_store: bool = True
    active: bool = True
    featured: bool = False
    banner_image_url: Optional[str] = None


# ===================================================================
# HELPERS
# ===================================================================
def only_digits(s: str) -> str:
    return re.sub(r"\D", "", s or "")


def map_produto_pdv(
    p: dict,
    regular_price: float = 0.0,
    club_price: Optional[float] = None,
    stock: int = 0,
) -> Product:
    """ProdutoDto real do PDV LEGAL -> Product do app."""
    cod = str(p.get("codigo") or p.get("codProduto") or p.get("id") or "")
    name = str(p.get("descricaoCupom") or p.get("descricaoDetalhada") or p.get("descricao") or "").strip()
    return Product(
        id=cod,
        pdv_product_id=cod,
        sku=str(p.get("codRefExterna") or "") or None,
        ean=str(p.get("codigoEAN") or p.get("codEAN") or "") or None,
        name=name,
        description=str(p.get("descricaoDetalhada") or name),
        brand=str(p.get("marca") or "") or None,
        category_id=str(p.get("codGrupo") or "") or None,
        unit=str(p.get("unidade") or "un"),
        regular_price=regular_price,
        club_price=club_price,
        stock_quantity=stock,
        active=bool(p.get("status", True)),
        image_url=p.get("imagem") or None,
    )


def map_grupo_pdv(g: dict) -> Category:
    """GrupoProdutoDto real do PDV LEGAL -> Category."""
    return Category(
        id=str(g.get("codigo") or g.get("id") or ""),
        name=str(g.get("nome") or g.get("descricao") or ""),
    )


async def fetch_price_table(filial: str | int) -> dict[str, float]:
    """Tabela de preço por filial (codProduto -> valor). Com cache TTL."""
    key = f"price:{filial}"
    cached = _cache_get(key)
    if cached is not None:
        return cached
    out: dict[str, float] = {}
    try:
        itens = await pdv_get(PdvRoutes.tabela_preco(filial))
        for it in itens or []:
            cod = str(it.get("codProduto") or "")
            val = float(it.get("valor") or 0)
            if cod and val > 0:
                out[cod] = val
    except Exception as e:
        logger.warning("[catalog] falha tabela preço filial %s: %s", filial, e)
    _cache_set(key, out)
    return out


async def fetch_stock_map(filial: str | int) -> dict[str, int]:
    """Estoque por filial (codProduto -> quantidade). Com cache TTL."""
    key = f"stock:{filial}"
    cached = _cache_get(key)
    if cached is not None:
        return cached
    out: dict[str, int] = {}
    try:
        itens = await pdv_get(PdvRoutes.estoque_por_filial(filial))
        for it in itens or []:
            cod = str(it.get("codigo") or "")
            qty = int(float(it.get("quantidade") or 0))
            if cod:
                out[cod] = qty
    except Exception as e:
        logger.warning("[catalog] falha estoque filial %s: %s", filial, e)
    _cache_set(key, out)
    return out


async def fetch_pdv_produtos() -> list[dict]:
    """Lista de produtos do PDV com cache."""
    cached = _cache_get("produtos")
    if cached is not None:
        return cached
    produtos = await pdv_get(PdvRoutes.produtos) or []
    _cache_set("produtos", produtos)
    return produtos


async def fetch_pdv_grupos() -> list[dict]:
    """Lista de grupos do PDV com cache."""
    cached = _cache_get("grupos")
    if cached is not None:
        return cached
    grupos = await pdv_get(PdvRoutes.grupo_produtos) or []
    _cache_set("grupos", grupos)
    return grupos


async def fetch_club_price_map() -> dict[str, float]:
    """Carrega a tabela de preço do Clube (filial específica do clube)."""
    if not config.club_price_table_id:
        return {}
    return await fetch_price_table(config.club_price_table_id)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------- Cache TTL ----------------
_cache: dict[str, tuple[float, Any]] = {}
CACHE_TTL = 60.0  # segundos


def _cache_get(key: str) -> Any | None:
    import time as _t
    item = _cache.get(key)
    if not item:
        return None
    ts, val = item
    if _t.time() - ts > CACHE_TTL:
        _cache.pop(key, None)
        return None
    return val


def _cache_set(key: str, val: Any) -> None:
    import time as _t
    _cache[key] = (_t.time(), val)


# ===================================================================
# HEALTH
# ===================================================================
@app.get("/api/health")
@api.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "moriah-backend",
        "pdv_configured": config.pdv_configured,
        "pdv_base_url": config.pdv_base_url,
        "time": now_iso(),
    }


# ===================================================================
# CATÁLOGO
# ===================================================================
@api.get("/categories")
async def get_categories(only_with_products: bool = Query(True)):
    """Lista categorias. Por padrão remove as que não têm produtos com preço cadastrado."""
    if config.pdv_configured:
        try:
            grupos = await fetch_pdv_grupos()
            cats = [map_grupo_pdv(g).model_dump() for g in (grupos or []) if g.get("ativo", True)]

            if only_with_products and cats:
                # Conta produtos por categoria
                produtos = await fetch_pdv_produtos()
                price_map = await fetch_price_table(config.pdv_cod_filial)
                counts: dict[str, int] = {}
                for p in produtos or []:
                    cod = str(p.get("codigo") or "")
                    grp = str(p.get("codGrupo") or "")
                    if grp and price_map.get(cod, 0) > 0 and p.get("status", True):
                        counts[grp] = counts.get(grp, 0) + 1
                cats = [c | {"product_count": counts.get(c["id"], 0)} for c in cats]
                cats = [c for c in cats if c["product_count"] > 0]

            if cats:
                return {"data": cats, "source": "pdv"}
        except Exception as e:
            logger.warning("[catalog] PDV falhou em grupoprodutos, usando mock: %s", e)
    return {"data": MOCK_CATEGORIES, "source": "mock"}


@api.get("/products")
async def get_products(
    category_id: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    page: Optional[int] = Query(None),
):
    if config.pdv_configured:
        try:
            produtos = await fetch_pdv_produtos()
            # Tabela de preços da filial principal (preço regular)
            price_map = await fetch_price_table(config.pdv_cod_filial)
            # Estoque por produto na filial
            stock_map = await fetch_stock_map(config.pdv_cod_filial)
            # Tabela de preço do Clube (opcional)
            club_map = await fetch_club_price_map()

            out: list[dict] = []
            for p in produtos or []:
                cod = str(p.get("codigo") or "")
                if not cod:
                    continue
                regular = price_map.get(cod, 0.0)
                club = club_map.get(cod)
                # Só exibe produtos com preço cadastrado e ativos
                if regular <= 0 or not p.get("status", True):
                    continue
                stock = stock_map.get(cod, 0)
                prod = map_produto_pdv(p, regular_price=regular, club_price=club, stock=stock).model_dump()
                out.append(prod)

            # Filtros locais (PDV não suporta filtro em /produtos/get)
            if category_id:
                out = [x for x in out if str(x.get("category_id")) == str(category_id)]
            if q:
                ql = q.lower()
                out = [x for x in out if ql in x["name"].lower() or (x.get("brand") and ql in str(x["brand"]).lower())]

            if out:
                return {"data": out, "source": "pdv", "total": len(out)}
            logger.info("[catalog] PDV sem produtos com preço cadastrado, usando mock")
        except Exception as e:
            logger.warning("[catalog] PDV falhou em produtos, usando mock: %s", e)

    items = MOCK_PRODUCTS
    if category_id:
        items = [p for p in items if p["category_id"] == category_id]
    if q:
        ql = q.lower()
        items = [
            p for p in items
            if ql in p["name"].lower() or (p.get("brand") and ql in p["brand"].lower())
        ]
    return {"data": items, "source": "mock"}


# ===================================================================
# CLIENTE / CLUBE
# ===================================================================
async def _pdv_validate_club(cpf: str) -> dict:
    """Valida no PDV LEGAL se o CPF é membro ativo do clube.
    Busca rápida exige no mínimo 3 caracteres (vamos passar o CPF inteiro).
    """
    doc = only_digits(cpf)
    if len(doc) != 11:
        return {"club_active": False}
    try:
        result = await pdv_get(PdvRoutes.cliente_busca_rapida(doc))
        cliente = result[0] if isinstance(result, list) and result else result
        if not cliente:
            return {"club_active": False}
        codigo = str(cliente.get("codigo") or cliente.get("codCliente") or "")
        is_member = bool(
            cliente.get("clube") is True
            or cliente.get("participaClube") is True
            or cliente.get("flagClube") == "S"
            or cliente.get("codTabelaPreco")
        )
        return {
            "club_active": is_member,
            "pdv_customer_id": codigo or None,
            "name": str(cliente.get("nome") or "") or None,
        }
    except Exception as e:
        logger.warning("[club] erro validando: %s", e)
        return {"club_active": False}


@api.post("/club/validate")
async def validate_club(body: dict):
    cpf = (body or {}).get("cpf", "")
    if not cpf:
        raise HTTPException(status_code=400, detail="CPF obrigatório.")
    if not config.pdv_configured:
        # Em modo mock, considera todo CPF válido como membro
        return {"club_active": True, "name": None, "pdv_customer_id": None, "source": "mock"}
    return await _pdv_validate_club(cpf)


@api.get("/customers/lookup")
async def lookup_customer(cpf: str = Query(...)):
    if not config.pdv_configured:
        return {"club_active": True, "name": None, "pdv_customer_id": None, "source": "mock"}
    return await _pdv_validate_club(cpf)


@api.post("/customers")
async def register_customer(body: CustomerIn):
    doc = only_digits(body.cpf)
    if len(doc) != 11:
        raise HTTPException(status_code=400, detail="CPF inválido.")

    pdv_customer_id: Optional[str] = None
    if config.pdv_configured:
        try:
            found = await pdv_get(PdvRoutes.cliente_busca_rapida(doc))
            cliente = found[0] if isinstance(found, list) and found else found
            pdv_customer_id = str(cliente.get("codigo") or cliente.get("codCliente")) if cliente else None
        except Exception:
            pdv_customer_id = None

        payload = {
            "codigo": pdv_customer_id,
            "nome": body.name,
            "cpfCnpj": doc,
            "email": body.email,
            "telefone": only_digits(body.phone),
            "participaClube": body.accepted_club_terms,
            "endereco": body.address.model_dump() if body.address else None,
        }
        try:
            saved = await (pdv_put(PdvRoutes.cliente_update, payload) if pdv_customer_id else pdv_post(PdvRoutes.cliente_save, payload))
            if saved:
                pdv_customer_id = str(saved.get("codigo") or pdv_customer_id or "")
        except Exception as e:
            logger.warning("[customers] PDV save falhou: %s. Seguindo em mock.", e)

    # Salva localmente no Mongo
    cust_id = f"cust-{doc}"
    doc_to_store = {
        "id": cust_id,
        "pdv_customer_id": pdv_customer_id,
        "name": body.name,
        "cpf": doc,
        "email": body.email,
        "phone": body.phone,
        "accepted_club_terms": body.accepted_club_terms,
        "address": body.address.model_dump() if body.address else None,
        "created_at": now_iso(),
    }
    await db.customers.update_one({"id": cust_id}, {"$set": doc_to_store}, upsert=True)

    return Customer(
        id=cust_id,
        pdv_customer_id=pdv_customer_id,
        name=body.name,
        cpf=doc,
        email=body.email,
        phone=body.phone,
        accepted_club_terms=body.accepted_club_terms,
        club_active=body.accepted_club_terms,  # otimista; validado no checkout
        address=body.address,
    ).model_dump()


# ===================================================================
# PEDIDOS
# ===================================================================
def _generate_order_id() -> str:
    return f"MORIAH-{datetime.now().year}-{uuid.uuid4().hex[:6].upper()}"


@api.post("/orders")
async def submit_order(body: OrderIn):
    if not body.items:
        raise HTTPException(status_code=400, detail="Pedido sem itens.")

    # Revalida clube
    is_club_member = False
    if body.customer_cpf:
        validated = await validate_club({"cpf": body.customer_cpf})
        is_club_member = bool(validated.get("club_active"))

    # Recalcula preços efetivos no servidor (nunca confia no app)
    lines: list[OrderItem] = []
    subtotal = 0.0
    club_discount = 0.0

    # Index by product id for name lookup
    name_map = {p["pdv_product_id"]: p["name"] for p in MOCK_PRODUCTS}

    for it in body.items:
        eligible = is_club_member and it.club_unit_price < it.regular_unit_price
        unit = it.club_unit_price if eligible else it.regular_unit_price
        line_sub = it.regular_unit_price * it.quantity
        line_disc = (it.regular_unit_price - unit) * it.quantity
        subtotal += line_sub
        club_discount += line_disc
        lines.append(OrderItem(
            pdv_product_id=it.pdv_product_id,
            name=name_map.get(it.pdv_product_id),
            quantity=it.quantity,
            regular_unit_price=it.regular_unit_price,
            club_unit_price=unit,
            discount_reason="CLUBE_MORIAH" if eligible else None,
        ))

    external_order_id = body.external_order_id or _generate_order_id()
    pdv_sale_id: Optional[str] = None

    # Registra venda no PDV LEGAL via Integrador (pedido externo) se configurado
    if config.pdv_configured:
        # Estrutura aceita pela rota /integrador/savePedido (pedido externo do app)
        pedido_payload = {
            "identificador": external_order_id,
            "codFilial": int(config.pdv_cod_filial) if str(config.pdv_cod_filial).isdigit() else config.pdv_cod_filial,
            "codCliente": body.customer_pdv_id,
            "cpfCliente": only_digits(body.customer_cpf or ""),
            "formaPagamento": body.payment_method,
            "tipoEntrega": body.delivery_type,
            "observacao": "Pedido via app Mercado Moriah",
            "itens": [
                {
                    "sequencia": idx + 1,
                    "codProduto": l.pdv_product_id,
                    "quantidade": l.quantity,
                    "valorUnitario": l.club_unit_price,
                    "valorUnitarioOriginal": l.regular_unit_price,
                    "desconto": max(0.0, (l.regular_unit_price - l.club_unit_price) * l.quantity),
                    "observacao": l.discount_reason,
                }
                for idx, l in enumerate(lines)
            ],
        }
        try:
            res = await pdv_post(PdvRoutes.integrador_save_pedido, pedido_payload)
            pdv_sale_id = str(res.get("codigo") or res.get("id") or res.get("identificador") or external_order_id) if res else external_order_id
            logger.info("[orders] pedido registrado no PDV: %s", pdv_sale_id)
        except Exception as e:
            logger.warning("[orders] PDV /integrador/savePedido falhou: %s — pedido salvo localmente.", e)

    total = subtotal - club_discount
    order = Order(
        external_order_id=external_order_id,
        pdv_sale_id=pdv_sale_id,
        is_club_member=is_club_member,
        subtotal=round(subtotal, 2),
        club_discount=round(club_discount, 2),
        total=round(total, 2),
        status="confirmed",
        delivery_type=body.delivery_type,
        payment_method=body.payment_method,
        scheduled_slot=body.scheduled_slot,
        items=lines,
        created_at=now_iso(),
    )

    # Persiste localmente
    doc = order.model_dump()
    doc["customer_cpf"] = only_digits(body.customer_cpf or "")
    await db.orders.insert_one(doc)

    return order.model_dump()


@api.get("/orders")
async def list_orders(cpf: Optional[str] = Query(None)):
    q: dict[str, Any] = {}
    if cpf:
        q["customer_cpf"] = only_digits(cpf)
    docs = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"data": docs}


# ===================================================================
# PROMOÇÕES / CONFIG CLUBE (persistido no Mongo)
# ===================================================================
DEFAULT_SETTINGS = ClubSettings().model_dump()


async def _get_settings_doc() -> dict:
    doc = await db.club_settings.find_one({"_id": "settings"}, {"_id": 0})
    if not doc:
        await db.club_settings.update_one(
            {"_id": "settings"}, {"$set": {**DEFAULT_SETTINGS}}, upsert=True
        )
        return DEFAULT_SETTINGS
    return doc


@api.get("/promotions")
async def list_promotions():
    docs = await db.promotions.find({}, {"_id": 0}).to_list(200)
    return {"data": docs}


@api.get("/promotions/active")
async def active_promotions():
    now = now_iso()
    docs = await db.promotions.find(
        {"active": True, "start_date": {"$lte": now}, "end_date": {"$gte": now}},
        {"_id": 0},
    ).to_list(200)
    return {"data": docs}


@api.get("/promotions/settings")
async def get_settings():
    return await _get_settings_doc()


def _require_admin(x_admin_key: Optional[str]):
    if not config.admin_api_key or x_admin_key != config.admin_api_key:
        raise HTTPException(status_code=401, detail="Não autorizado.")


@api.put("/promotions/settings")
async def put_settings(body: ClubSettings, x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")):
    _require_admin(x_admin_key)
    await db.club_settings.update_one({"_id": "settings"}, {"$set": body.model_dump()}, upsert=True)
    return body.model_dump()


@api.put("/promotions/{promo_id}")
async def upsert_promotion(promo_id: str, body: ClubPromotion, x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")):
    _require_admin(x_admin_key)
    promo = body.model_dump()
    promo["id"] = promo_id
    await db.promotions.update_one({"id": promo_id}, {"$set": promo}, upsert=True)
    return promo


@api.delete("/promotions/{promo_id}", status_code=204)
async def delete_promotion(promo_id: str, x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")):
    _require_admin(x_admin_key)
    await db.promotions.delete_one({"id": promo_id})
    return None


# ===================================================================
# WEBHOOK PDV LEGAL
# ===================================================================
@api.post("/webhooks/pdvlegal")
async def pdv_webhook(req: Request, x_webhook_token: Optional[str] = Header(None, alias="X-Webhook-Token")):
    if not config.webhook_token or x_webhook_token != config.webhook_token:
        raise HTTPException(status_code=401, detail="Webhook não autorizado.")
    payload = await req.json()
    summary = {
        "produtos": len(payload.get("produtos") or []),
        "precos": len(payload.get("precos") or []),
        "estoque": len(payload.get("estoque") or []),
        "vendas": len(payload.get("vendas") or []),
    }
    # Invalida cache para próxima requisição buscar dados frescos
    _cache.clear()
    logger.info("[webhook] mudanças recebidas: %s — cache invalidado", summary)
    return {"received": True, "summary": summary, "cache_cleared": True}


@api.post("/admin/cache/clear")
async def admin_clear_cache(x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")):
    _require_admin(x_admin_key)
    n = len(_cache)
    _cache.clear()
    return {"cleared": n}


@api.post("/admin/sync")
async def admin_force_sync(x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")):
    """Força sincronização puxando catálogo do PDV LEGAL agora."""
    _require_admin(x_admin_key)
    if not config.pdv_configured:
        raise HTTPException(status_code=400, detail="PDV LEGAL não configurado.")
    _cache.clear()
    grupos = await fetch_pdv_grupos()
    produtos = await fetch_pdv_produtos()
    price_map = await fetch_price_table(config.pdv_cod_filial)
    stock_map = await fetch_stock_map(config.pdv_cod_filial)
    return {
        "categories": len(grupos),
        "products_total": len(produtos),
        "products_with_price": sum(1 for p in produtos if price_map.get(str(p.get("codigo") or ""), 0) > 0),
        "stock_items": len(stock_map),
        "synced_at": now_iso(),
    }


# ===================================================================
# REGISTER ROUTES
# ===================================================================
app.include_router(api)


@app.get("/")
async def root():
    return {"service": "moriah-backend", "docs": "/docs", "health": "/api/health"}


@app.on_event("shutdown")
async def shutdown_db_client():
    mongo.close()
