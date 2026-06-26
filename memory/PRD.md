# Moriah Mercado — PRD (Iteração 3)

## Visão geral
Plataforma 3 em 1 para o **Mercado Moriah** (Marília/SP, CNPJ 66.222.719/0001-85):
1. **App cliente** (Expo iOS/Android/Web) com delivery & Clube de descontos
2. **Site institucional** (web responsivo) sem delivery, com cadastros do Clube
3. **Painel ADM** (web protegido por login) integrado à API oficial PDV LEGAL

## Stack
- **Frontend**: Expo 54 + expo-router (mobile + web na mesma base)
- **Backend**: FastAPI + Motor (MongoDB) + httpx + PyJWT
- **Integração externa**: PDV LEGAL — API oficial `https://api.pdvlegal.com.br/v1`

## URLs
| Rota | O quê |
|---|---|
| `/` ou `/(tabs)/` | App cliente delivery |
| `/site` | Site institucional |
| `/admin/login` | Login do painel ADM |
| `/admin/dashboard` | Dashboard administrativo |
| `/admin/{entidade}` | Listagem CRUD por entidade |
| `/api/health` | Health check backend |
| `/docs` | Swagger UI |

## Painel ADM — entidades disponíveis
| Entidade | URL ADM | Fonte | Status |
|---|---|---|---|
| Dashboard | `/admin/dashboard` | Mongo + PDV | ✅ |
| Produtos | `/admin/produtos` | PDV LEGAL | ✅ leitura |
| Grupos | `/admin/grupos` | PDV LEGAL | ✅ leitura |
| Classes | `/admin/classes` | PDV LEGAL | ✅ leitura |
| Tabela de Preço | `/admin/tabela_preco` | PDV LEGAL | ✅ leitura |
| Estoque | `/admin/estoque` | PDV LEGAL | ✅ leitura |
| Fornecedores | `/admin/fornecedores` | PDV LEGAL | ✅ leitura |
| Clientes | `/admin/clientes` | PDV LEGAL | ✅ leitura |
| Filiais | `/admin/filiais` | PDV LEGAL | ✅ leitura |
| Leads do Site | `/admin/leads` | MongoDB local | ✅ |
| Configurações | `/admin/settings` | local | ✅ (sync, cache clear) |

Endpoints backend para CRUD completo já existem (`POST/PUT/DELETE /api/admin/pdv/{entity}`) — telas de edição em fase 2.

## Site institucional — recursos
- Navbar com logo Moriah real (PNG sem fundo preto), menu, CTA "ADM" e "Abrir App"
- Hero verde com headline, sub, stats (10mil clientes / 500 produtos / 20 anos), imagem ilustrativa, badge "Até 30% OFF"
- 6 cards de benefícios do Clube
- Banner de Ofertas redirecionando ao app
- Formulário de cadastro do Clube (nome, email, telefone, CPF opcional) → `POST /api/web/club-signup`
- Footer com endereço, telefone, Instagram, WhatsApp

## Validação (Iteração 3)
- **20/20 testes backend** PASSED (pytest)
- **Frontend** validado por screenshots: site, admin login, dashboard, fornecedores, produtos, grupos, tabela_preco, leads
- **Dados reais do PDV LEGAL**: 39 produtos, 18 com preço, 13 grupos, 5 fornecedores, filiais

## Endpoints PDV LEGAL utilizados (oficial v1)
- `/token` (OAuth2 ROPC)
- `/v1/produtos`, `/v1/produtos/{cod}`
- `/v1/grupoprodutos`, `/v1/grupoprodutos/{cod}`
- `/v1/classesprodutos`, `/v1/classesprodutos/{cod}`
- `/v1/tabelapreco?CodFilial=&DataInicial=`
- `/v1/estoque`, `/v1/estoque/saldo/{cod}`
- `/v1/cliente`, `/v1/cliente/buscarapida/{cpf}`
- `/v1/fornecedor`
- `/v1/filial`
- `/v1/venda` (vendas/cupons)
- `/v1/impostos/{cfop,csosn,cst,piscofins,icms,unidademedida,ncm,cest}`

## Fases futuras (combinado)
- **Fase 2**: Recebimento por XML NF-e + conferência cega de estoque
- **Fase 3**: Sistema de cotação multifornecedor (link público por fornecedor + comparativo)
- **Fase 4**: Adaptação PDV restaurante → supermercado (balança, peso variável, PLU)
