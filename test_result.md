#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================
# Same protocol as before; sub-agents must preserve this block.
#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

user_problem_statement: |
  Moriah Mercado supermarket app. Iteração 5 (atual):
  1. Validar correções da iteração 4 (admin-shell navigation + cotacao public mobile layout).
  2. Implementar fluxo interativo de Conferência Cega — após upload do XML da NF-e,
     o sistema deve perguntar para cada item (com quantidade > 1 OU detectado como fardo)
     se é "individual" ou "conjunto (fardo)". Para conjunto, registrar quantos itens há no fardo.
     Disponível tanto no painel admin (web) quanto no app mobile (funcionários).

backend:
  - task: "POST /api/admin/recebimento/{recv_id}/decisoes — salva decisões individual/conjunto por item, recalcula qtd_unidades_total"
    implemented: true
    working: "NA"
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          Novo endpoint adicionado entre GET /recebimento/{id} e POST /recebimento/{id}/conferir.
          Aceita body {decisoes:[{codigo, decisao:individual|conjunto, unidades_por_fardo, vende_em, estoca_em}]}.
          Recalcula qtd_unidades_total para cada item: se conjunto -> qtd_com * upf; se individual -> qtd_com.
          Atualiza status do recebimento para "decisoes_aplicadas". Requer admin Bearer JWT.

  - task: "Existing endpoints /recebimento/* and /cotacao/* preserved"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
      - working: true
        agent: "main"
        comment: "Parse/save/list/get/conferir do recebimento e cotação pública/admin não foram alteradas."

frontend:
  - task: "AdminShell — fix navigation error 'Attempted to navigate before mounting Root Layout'"
    implemented: true
    working: true
    file: "/app/frontend/src/admin-shell.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: |
          Substituído router.replace dentro de useEffect por <Redirect href='/admin/login'/> em
          render quando token ausente. Image.resizeMode movido de style para prop. Verificado via
          screenshot: /admin/recebimento abre direto sem erro vermelho.

  - task: "Cotacao public page — fix mobile layout (1 letter per line bug)"
    implemented: true
    working: true
    file: "/app/frontend/app/cotacao/[token].tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: |
          itemRow agora usa flexDirection: 'column' quando width < 720px. Nome do produto não fica
          mais comprimido em 10px. Validado via screenshot em viewport 390x844.

  - task: "Admin Recebimento — novo step Decisões (Individual/Conjunto)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/admin/recebimento.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          Inserido step "Individual/Conjunto" entre Revisar Itens e Conferência Cega.
          Itens com qty > 1 OU tipo_embalagem=fardo/caixa/duvida aparecem para decisão.
          Cada item tem toggle Individual/Conjunto, input "Unid. por fardo" (se conjunto),
          chips "Vende em: Unidade/Fardo". Bulk buttons "Tudo Individual" / "Tudo Conjunto".
          Após salvar, recalcula qtd_unidades_total via novo endpoint /decisoes e segue para
          conferência cega. Tela de conferência mostra badge INDIVIDUAL/CONJUNTO e a unidade
          de contagem correta.

  - task: "Mobile Conferência Cega — /conferencia (login + lista + detalhe)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/conferencia/index.tsx, [id].tsx, _layout.tsx, /app/frontend/src/employee-api.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          Nova rota /conferencia para funcionários. Login via /api/admin/login (storage cross-platform).
          Lista recebimentos com status colorido. Detalhe /conferencia/{id} mostra um item por vez
          (large qty input com +/-) respeitando decisão individual/conjunto e unidade. Submit envia
          conferência e mostra resultado com estatísticas + divergências.
          Acessível via tab Profile (link "Conferência de Recebimento" e versão anônima "Sou funcionário").

metadata:
  created_by: "main_agent"
  version: "5.0"
  test_sequence: 5
  run_ui: false

test_plan:
  current_focus:
    - "POST /api/admin/recebimento/{recv_id}/decisoes endpoint"
    - "Fluxo completo recebimento web: upload XML -> review -> decisoes (individual/conjunto + unid_por_fardo) -> save -> blind conference -> result"
    - "Mobile /conferencia: login funcionário -> lista recebimentos -> detalhe -> submeter conferência"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Iteração 5 concluída pelo main agent.
      Tests:
      1. Verifique que POST /api/admin/recebimento/{id}/decisoes:
         - retorna 200 com itens atualizados (decisao_embalagem, unidades_por_fardo, qtd_unidades_total recalculado)
         - sem token -> 401
         - recv_id inválido -> 404
         - se decisao=conjunto e upf=12 e qtd_com=10 -> qtd_unidades_total=120
         - se decisao=individual -> qtd_unidades_total=qtd_com
      2. Fluxo end-to-end web em /admin/recebimento:
         - login admin (admin@moriahmercado.com / Moriah@2026)
         - cole o XML de teste (item FARDO com fator 6, item UN com qtd 24, item UN com qtd 1)
         - na review veja 3 itens com badges corretos
         - botão deve indicar "Próximo: marcar individual/conjunto (2)" (item de qtd 1 é filtrado)
         - na tela de decisões, FARDO está pre-marcado conjunto/6 unid; UN24 pre-marcado individual
         - clique "Tudo Individual" -> ambos viram individual; "Tudo Conjunto" -> ambos viram conjunto
         - salve as decisões e siga para conferência cega
         - na conferência, itens conjunto têm badge "CONJUNTO ×N" e a unidade muda para "fardo"
      3. Mobile /conferencia:
         - login com mesmas credenciais
         - lista mostra recebimentos com status dots
         - clique em um aguardando_conferencia -> abre tela um-item-por-vez com botões +/-
         - submeter conferência com nome de conferente -> mostra tela de resultado com stats e divergências
      4. Regressão das correções de iter4: /admin/recebimento e /admin/cotacoes acessíveis direto
         por URL (não devem mais lançar erro de Root Layout); /cotacao/{token} em mobile mostra
         nomes de produtos legíveis (não 1 letra por linha).

      Credenciais já estão em /app/memory/test_credentials.md.
