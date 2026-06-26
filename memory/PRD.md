# Moriah Mercado — PRD

## Visão geral
App mobile (Expo / React Native) + backend FastAPI que reproduz o app Flutter "Mercado Moriah". O backend é um intermediário seguro entre o app e a API **PDV LEGAL / Tablet Cloud** (software da Tablet Cloud). As credenciais OAuth2 OEM ficam exclusivamente no backend.

## Stack
- **Frontend**: Expo 54, expo-router, TypeScript, @expo/vector-icons (Ionicons)
- **Backend**: FastAPI (Python), httpx (OAuth2 ROPC), Motor/MongoDB
- **Integração externa**: PDV LEGAL — OAuth2 ROPC em `/token`, rotas `/v1/produtos`, `/v1/grupoprodutos`, `/v1/cliente`, `/v1/venda`, `/v1/tabelapreco`, `/v1/promocoes`, etc.

## Credenciais PDV LEGAL configuradas
```
PDV_BASE_URL=https://api.tabletcloud.com.br
PDV_CLIENT_ID=31759
PDV_CLIENT_SECRET=PEAF-5198-0119-5663
PDV_USERNAME=ATENDIMENTO@VITALSOLUCOESPAGAMENTOS.COM.BR
PDV_PASSWORD=tjzp-5890-6895-2468@7396589
```
✅ **Token OAuth2 obtido com sucesso** (expira em ~12h, renovação automática).
⚠️ As rotas `/v1/produtos` e `/v1/grupoprodutos` retornam **404** no ambiente OEM atual (ainda sem produtos cadastrados). Backend possui **fallback automático para catálogo mock** com 22 produtos e 8 categorias para o app funcionar 100% em desenvolvimento e demo.

## Endpoints backend (`/api/...`)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Healthcheck + status PDV |
| GET | `/api/categories` | Lista categorias (PDV ou mock) |
| GET | `/api/products?category_id=&q=` | Lista produtos com filtro |
| POST | `/api/customers` | Cadastra cliente (vai pro PDV se possível) |
| GET | `/api/customers/lookup?cpf=` | Busca cliente |
| POST | `/api/club/validate` | Valida CPF no Clube |
| POST | `/api/orders` | Registra venda (revalida clube no servidor) |
| GET | `/api/orders?cpf=` | Lista pedidos |
| GET/PUT | `/api/promotions/settings` | Config admin |
| GET | `/api/promotions` / `/active` | Lista promoções |
| PUT/DELETE | `/api/promotions/:id` | CRUD admin (X-Admin-Key) |
| POST | `/api/webhooks/pdvlegal` | Webhook PDV (X-Webhook-Token) |

## Telas do app
- **Tabs**: Início, Categorias, Carrinho, Pedidos, Perfil
- **Stack**: detalhe produto, lista por categoria, busca, cadastro/registro, regulamento do Clube, checkout, sucesso, detalhe de pedido

## Fluxo principal
1. Usuário abre app → vê home com Clube CTA + categorias + ofertas
2. Navega categoria → adiciona produto ao carrinho
3. Vai pro carrinho → finaliza
4. Se não tem conta → cadastro (CPF + aceite Clube)
5. Checkout → seleciona entrega + pagamento → confirma
6. Backend revalida clube, registra venda no PDV, persiste localmente
7. Tela de sucesso com economia destacada

## Regra de ouro
O app **nunca** decide se o cliente é membro do Clube — o backend revalida em `/api/club/validate` antes de aplicar qualquer desconto na venda enviada ao PDV.

## Hospedagem para produção
- Backend Python na própria plataforma Emergent ou em Render/Railway (qualquer ASGI)
- Frontend Expo via botão "Publish" do Emergent (gera APK/IPA)
- Configurar webhook do PDV LEGAL apontando para `https://<host>/api/webhooks/pdvlegal` com header `X-Webhook-Token`
