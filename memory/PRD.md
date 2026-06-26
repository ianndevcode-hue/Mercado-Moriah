# Moriah Mercado — PRD

## Visão geral
App mobile (Expo / React Native) + backend FastAPI integrado à API real **PDV LEGAL / Tablet Cloud** (https://api.tabletcloud.com.br). Reproduz funcionalidade do app Flutter original e mantém credenciais OAuth2 ROPC apenas no backend.

## Stack
- **Frontend**: Expo 54, expo-router, TypeScript, @expo/vector-icons (Ionicons)
- **Backend**: FastAPI (Python), httpx (OAuth2 ROPC), Motor/MongoDB
- **Integração externa**: PDV LEGAL — OAuth2 ROPC em `/token`

## Status atual ✅
- ✅ Backend conectado à API real PDV LEGAL (rotas SEM prefixo `/v1/`)
- ✅ Token OAuth2 obtido automaticamente (renova a cada ~12h)
- ✅ **13 categorias reais** sincronizadas
- ✅ **39 produtos reais** sincronizados (18 com preço cadastrado, demais filtrados)
- ✅ Estoque real sincronizado
- ✅ Filial: **MORIAH MERCADO (cód 38429)** em Marília/SP — CNPJ 66222719000185
- ✅ Cache TTL 60s para reduzir round-trips ao PDV
- ✅ Categorias com 0 produtos são ocultadas automaticamente

## Endpoints PDV LEGAL utilizados
| Recurso | Rota | Método |
|---|---|---|
| Token | `/token` | POST (form-urlencoded) |
| Filial | `/filial/get` | GET |
| Categorias | `/grupoprodutos/get` | GET |
| Produtos | `/produtos/get` | GET |
| Tabela preço | `/tabelapreco/get/{filial}` | GET |
| Estoque | `/estoque/get/{filial}` | GET |
| Buscar cliente | `/cliente/buscarapida/{cpf}` | GET |
| Salvar cliente | `/cliente/save` / `/cliente/update` | POST/PUT |
| Enviar pedido | `/integrador/savePedido` | POST |
| Promoções | `/promocoes/get/{filial}` | GET |

## Endpoints próprios do backend (`/api/...`)
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Healthcheck + status PDV |
| GET | `/api/categories?only_with_products=true` | Categorias (filtra vazias) |
| GET | `/api/products?category_id=&q=` | Produtos com filtro |
| POST | `/api/customers` | Cadastra cliente |
| GET | `/api/customers/lookup?cpf=` | Busca cliente |
| POST | `/api/club/validate` | Valida CPF no Clube |
| POST | `/api/orders` | Registra venda via `/integrador/savePedido` |
| GET | `/api/orders?cpf=` | Lista pedidos |
| GET/PUT | `/api/promotions/settings` | Config admin (X-Admin-Key) |
| GET | `/api/promotions[/active]` | Lista promoções |
| PUT/DELETE | `/api/promotions/:id` | CRUD admin (X-Admin-Key) |
| POST | `/api/webhooks/pdvlegal` | Webhook PDV (invalida cache) |
| POST | `/api/admin/sync` | Força sync (admin) |
| POST | `/api/admin/cache/clear` | Limpa cache (admin) |

## Credenciais (em `/app/backend/.env`)
```
PDV_BASE_URL=https://api.tabletcloud.com.br
PDV_CLIENT_ID=31759
PDV_CLIENT_SECRET=PEAF-5198-0119-5663
PDV_USERNAME=ATENDIMENTO@VITALSOLUCOESPAGAMENTOS.COM.BR
PDV_PASSWORD=tjzp-5890-6895-2468@7396589
PDV_COD_FILIAL=38429
WEBHOOK_TOKEN=moriah-webhook-secret-change-me
ADMIN_API_KEY=moriah-admin-secret-change-me
CLUB_PRICE_TABLE_ID=  # (vazio até criar tabela do clube no PDV)
```

## Telas do app
- **Tabs**: Início, Categorias, Carrinho, Pedidos, Perfil
- **Stack**: detalhe produto, lista por categoria, busca, cadastro, regulamento clube, checkout, sucesso, detalhe de pedido

## Regra de ouro
O app **nunca** decide se o cliente é membro do Clube — backend revalida em `/cliente/buscarapida` antes de aplicar desconto e enviar a venda ao PDV.

## Próximos passos sugeridos
1. **Cadastrar preços** dos 21 produtos restantes em `/tabelapreco/get/38429` no PDV LEGAL → eles aparecerão automaticamente
2. **Criar tabela de preço do Clube** no PDV LEGAL e configurar `CLUB_PRICE_TABLE_ID` no `.env` → ativa preços Clube reais
3. **Configurar webhook** do PDV LEGAL apontando para `https://<host>/api/webhooks/pdvlegal` (header `X-Webhook-Token`)
4. Publicar via botão "Publish" do Emergent para gerar APK/IPA
