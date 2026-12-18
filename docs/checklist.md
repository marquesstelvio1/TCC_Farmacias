# Checklist de Alterações

> **Regra:** todo agente DEVE rever este ficheiro antes de iniciar tarefas e atualizá-lo ao concluir. Ser conciso e direto — menos tokens, mais ação.

## Como usar

1. Antes de começar: copia o template abaixo, preenche **Início** e **Tarefa**.
2. Durante: marca itens concluídos à medida que avança.
3. Ao terminar: preenche **Conclusão**, atualiza **Estado** e remove entradas concluídas antigas (>7 dias).

---

## Template

```markdown
### [TAREFA CURTA]
- **Início:** AAAA-MM-DD HH:MM
- **Conclusão:** AAAA-MM-DD HH:MM
- **Estado:** em progresso | concluído | bloqueado
- **Ficheiros:** lista dos principais alterados
- [ ] Item 1
- [ ] Item 2
- [ ] Verificação (build/testes)
```

---

## Planeado

### WebSocket (Socket.IO) + protecção de salas
- **Início:** 2026-12-18
- **Conclusão:** 2026-12-18
- **Estado:** concluído
- **Ficheiros:** backend/src/socket.ts (novo), backend/src/server.ts, frontend/src/services/socket.ts (novo), frontend/vite.shared.ts, backend/package.json, frontend/package.json
- [x] Instalado `socket.io` (backend) + `socket.io-client` (frontend)
- [x] Handshake autenticado: JWT obrigatório (`auth.token` ou header `Bearer`) — sem token → "autenticação necessária", token inválido → "token inválido", rejeitados antes de qualquer evento
- [x] Salas protegidas: `user:<id>` (privada, auto-join, só o dono entra), `role:<admin|estafeta|cliente|farmacia>` (tipo igual; admin/superadmin entra em qualquer role válido p/ observação; superadmin auto-entra em `role:admin`); salas desconhecidas/role inexistente → recusadas
- [x] Handlers `join`/`leave`/`rooms` com ack `{ ok, error }`, validação de tipo/tamanho da sala, logs de tentativas negadas (sem tokens)
- [x] CORS do Socket.IO restrito a `ALLOWED_ORIGINS`; helpers `getIO/emitToUser/emitToRole` prontos para eventos futuros
- [x] Frontend: `connectSocket/getSocket/joinSala/leaveSala/disconnectSocket` (lê token da persona: admin/estafeta/cliente/farmacia) + proxy Vite `/socket.io` com `ws: true`
- [x] Verificações: backend `tsc` + frontend `tsc` + `vite build` OK; **20/20 testes E2E** (sem token, token inválido, salas próprias/alheias, join numérico, roles); QA browser via proxy Vite: ligação + recusas corretas, 0 erros de console
- [x] Nota: outra sessão em paralelo reescreveu `server.ts` (helmet/rate-limiter/CORS) e removeu `initSocket` — reaplicado

### Segurança: Rate Limiting, HTTPS/Helmet, CORS, Proteção Admin e SQL Injection
- **Início:** 2026-12-18 17:26
- **Conclusão:** 2026-12-18 17:28
- **Estado:** concluído
- **Ficheiros:** backend/src/middleware/rateLimiter.ts, backend/src/{server,routes}.ts, backend/src/modules/admin/routes.ts, docs/seguranca.md
- [x] Criar `rateLimiter.ts` (`globalLimiter`, `authLimiter`, `adminLimiter`, `pagamentosLimiter`) e aplicar nas rotas
- [x] Configurar `helmet` (HSTS), redirecionamento HTTPS em produção, `trust proxy`, `express.json({ limit: '100kb' })` e CORS via `ALLOWED_ORIGINS`
- [x] Reforçar proteção das rotas `/admin/*` (`router.use(adminAuth)` + validação Zod em `usuarios` e `estafetas` + `idParamSchema`)
- [x] Atualizar `docs/seguranca.md` com o estado real implementado (incluindo proteção contra SQL Injection)
- [x] Verificação (`backend npm run build`)

### Sessões JWT mais longas (12h)
- **Início:** 2026-12-18
- **Conclusão:** 2026-12-18
- **Estado:** concluído
- **Ficheiros:** backend/src/modules/auth/routes.ts, backend/.env, backend/.env.example
- [x] `JWT_EXPIRES_IN=12h` adicionado ao `.env` (não existia → default 15m) e ao `.env.example`
- [x] Default do código alterado de `15m` → `12h` (aplica mesmo sem env)
- [x] Fix: `.env` sem newline final colou `JWT_EXPIRES_IN` à linha do `SUPERADMIN_PASSWORD` (corrigido; password preservada)
- [x] Verificação: login real devolve token de 12 h (expira 19/12 04:47) e é aceite nos endpoints admin (200)

### Modal de farmácias: mapa visível + reconhecimento de área específica
- **Início:** 2026-12-18 16:19
- **Conclusão:** 2026-12-18 16:20
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/FarmaciasAdminPage.tsx
- [x] Unificar modal sem passo escondido (mapa sempre visível no registo/edição)
- [x] Reconhecimento automático da área (reverse geocoding Nominatim) + círculo de área específica no mapa (500 m a 5 km)
- [x] Verificação (`tsc --noEmit` + `vite build`)

### Modal de registo de farmácias: NIF, mapa (lat/lng) e credenciais automáticas
- **Início:** 2026-12-18 16:12
- **Conclusão:** 2026-12-18 16:17
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/FarmaciasAdminPage.tsx, frontend/src/services/adminApi.ts, backend/src/modules/admin/{farmaciasSchemas,routes}.ts, supabase/migrations/20261218_004_farmacias_localizacao.sql
- [x] Migration 004 (`latitude`, `longitude` + RLS em `farmacias`) criada e aplicada à BD
- [x] Backend: `latitude`/`longitude` no `GET/POST/PUT /admin/farmacias` e geração automática de credenciais (`usuarios` tipo `farmacia` com `bcrypt` 12 rounds) em transação no `POST`
- [x] Frontend: campo NIF (10 dígitos), mapa Leaflet interativo (pesquisa Nominatim + clique + inputs lat/lng) e modal de credenciais geradas com cópia
- [x] Verificação (`backend npm run build` + `frontend tsc --noEmit` + `vite build`)

### Backend Marcas/Finanças/Estafetas + frontend ligado
- **Início:** 2026-12-18
- **Conclusão:** 2026-12-18
- **Estado:** concluído
- **Ficheiros:** backend/src/modules/admin/{routes,financeController,financeSchemas}.ts, backend/src/middleware/{validate,upload}.ts, backend/src/server.ts, frontend/src/services/adminApi.ts, frontend/src/pages/admin/{Marcas,Financas}AdminPage.tsx, supabase/migrations/20261218_*.sql, .gitignore
- [x] Rotas registadas com `adminAuth` + `validate`: marcas CRUD, POST /marcas/:id/logo, transações GET/POST, GET /financas/metricas, GET /financas/resumo-estafetas, POST /estafetas/:id/liquidar, POST /estafetas/:id/confirmar
- [x] `validate` passa a suportar `query` (só valida, sem reatribuir o getter do Express); parse no controller devolve 400 (não 500) em erro zod
- [x] Upload de logo real: `logoUpload` (multer memória, só imagens, 5 MB) + magic bytes (png/jpg/gif/webp) + ficheiro gravado em `backend/uploads/marcas/` com nome gerado no servidor + estático em `/api/uploads` (proxy /api do Vite cobre) + `uploads/` no .gitignore
- [x] `liquidar` cria transação despesa (status concluido); `confirmar` passa receitas pendentes → concluído (opcional `transacao_id`); resumo de estafetas corrigido (pagos=despesas, pendentes/confirmados=receitas, `FILTER` nas entregas)
- [x] Métricas financeiras alargadas: pedidos_nao_pagos, receita_pendente, receita_perdida
- [x] Migrations corrigidas: policies usam `is_admin()` (o `auth.uid()` devolve uuid e `usuarios.id` é integer — as policies nem criavam); + policy UPDATE/DELETE em transacoes; RLS + policies em usuarios na migration 003; índices em transacoes; `DROP POLICY IF EXISTS` para idempotência. **Aplicadas à BD remota**
- [x] Frontend: MarcasAdminPage (lista real, criar marca, upload, remover logo, excluir, erros/loading) e FinancasAdminPage (métricas + resumo reais, modal Liquidar funcional, Confirmar funcional, estados disabled) ligados à API via adminApi
- [x] Verificação: backend `npm run build` OK, frontend `tsc --noEmit` OK, `vite build` OK, **28/28 testes E2E API** (CRUD, upload+magic bytes+estático, 400/401/404, liquidar/confirmar, resumo), QA browser (Marcas + Finanças tabs, upload carregado, liquidação e confirmação com feedback, 0 erros de console). `npm test` backend: 1 falhanço pré-existente em `chatbot/test.ts` (script manual sem GOOGLE_API_KEY, faz process.exit)

### Persona Farmácia (página placeholder → funcional)
- **Início:** 2026-12-18 01:10
- **Conclusão:** 2026-12-18 01:15
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/farmacia/index.tsx (novo)
- [x] Página de gestão para farmácia (encomendas, cards de status)
- [x] Filtros (Todas/Pendentes/Em preparação/Prontas)
- [x] Lista de encomendas com status e valor
- [x] Verificação (tsc OK)

### Persona Cliente (expandir funcionalidades)
- **Início:** 2026-12-18 01:10
- **Conclusão:** 2026-12-18 01:20
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/cliente/index.tsx
- [x] Estado de carrinho (contador)
- [x] Adicionar ao carrinho nos botões de produtos
- [x] Modal de carrinho com contador e botão finalizar
- [x] Verificação (tsc OK)

### Página de IA: personagem Ayla + auditoria de código, UI e UX
- **Início:** 2026-12-18 10:22
- **Conclusão:** 2026-12-18 10:26
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/{AcompanhamentoAdminPage.tsx, AdminLayout.tsx}, backend/src/modules/admin/acompanhamento.ts
- [x] Auditar código (segurança, validação, edge cases) e UI/UX da página de IA
- [x] Atualizar personagem para Ayla (assistente da Cuida+) no frontend e backend
- [x] Corrigir brechas (Zod `role: enum`, limites de tamanho, delimitação de histórico, métricas de farmácias/estafetas/hoje vs ontem, validação de `localStorage`, race condition no input) e UI/UX (AvatarAyla, contraste, exclusão de conversa, a11y)
- [x] Verificação (`backend npm run build` + `frontend tsc --noEmit`)

### Corrigir erros de UI da tela de login do admin
- **Início:** 2026-12-18 10:11
- **Conclusão:** 2026-12-18 10:14
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/LoginAdminPage.tsx
- [x] Inspecionar tela de login do admin no browser e no código
- [x] Corrigir erros de UI identificados (`self-start` na logo branca, `overflow-hidden` no painel esquerdo, `min-h-screen` + `min-w-0` no formulário, contraste/acessibilidade)
- [x] Verificação (`tsc --noEmit` + `vite build` + screenshots desktop/mobile)

### Farmácias (redesign) + contexto angolano
- **Início:** 2026-12-17 (tarefa ativa)
- **Conclusão:** 2026-12-17
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/FarmaciasAdminPage.tsx, backend/src/modules/admin/{routes,farmaciasSchemas}.ts, supabase/migrations/20261217_002_farmacias_angola.sql, backend/scripts/seed-acompanhamento.js, frontend/src/services/adminApi.ts, frontend/src/pages/admin/DashboardAdminPage.tsx
- [x] Farmácias conforme mockup: header, 3 cartões, tabs, pesquisa, tabela com código FAR-xxxx, paginação
- [x] Contexto angolano: Kz em vez de R$, NIF em vez de CNPJ, localidades de Angola, telemóvel +244
- [x] Verificação (tsc + build + QA browser)

### Página Assistente IA (redesign frontend)
- **Início:** 2026-12-17 18:26
- **Conclusão:** 2026-12-17 18:45
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/AcompanhamentoAdminPage.tsx, docs/checklist.md
- [x] Layout conforme mockup (header "Acompanhamento operacional" + botão Nova conversa, coluna chat, sidebar escura "Acompanhamento pela IA")
- [x] Conversas locais: nova conversa, lista "Conversas recentes" (Hoje/Ontem), persistência em localStorage (máx. 20), título auto da 1.ª pergunta
- [x] "Sinais para rever" via GET /admin/dashboard (requerAtencao, 2 dígitos) + "Última análise: hoje, HH:MM"; linhas são links p/ Farmácias/Utilizadores
- [x] Chat ligado a POST /admin/acompanhamento/chat (histórico ≤20, otimista com rollback no erro, indicador de digitação, sugestões clicáveis, chips "Fontes")
- [x] Renderizador markdown leve (títulos/listas/caixa "O que merece atenção") sem innerHTML — regra AGENTS #não usar innerHTML
- [x] Removidos da UI: cards de métricas e botão "Gerar relatório" (endpoints backend intactos: GET /acompanhamento, POST /relatorio)
- [x] Verificação: `tsc --noEmit` limpo, `vite build` OK, QA browser E2E — página renderiza, pergunta respondeu com "Assistente Cuida+", nova conversa volta ao estado vazio, 0 erros de console (apenas HMR WS do Vite bloqueado pelo ambiente)
- [x] Nota: `SUPERADMIN_PASSWORD` do `.env` **não** corresponde ao hash da BD (pré-existente) — QA feito com token assinado; login real precisa de alinhar password

### 2. Fluxo de cadastro de farmácias
- [x] Definir: registo self-service ou só via admin? → **só via admin** (decisão do utilizador)
- [x] Backend: endpoint(s) de registo de farmácia → já existia (POST /admin/farmacias)
- [x] Frontend: formulário de cadastro → já existia em FarmaciasAdminPage (painel admin)
- [x] Validação de inputs + tratamento de erros
- [x] Testar fluxo de criação de farmácia

### 3. Testar o fluxo de farmácias — **OBSOLETA** (2026-12-17)
- [x] ~~Login persona farmacia (:5174)~~ — não existe persona/login de farmácia no projeto
- [x] ~~Fluxo cadastro → aprovação → gestão~~ — sem self-service (decisão: registo só via admin); sem persona farmácia

### 4. CRUD total de farmácias
- [x] Backend: GET/POST/PUT/DELETE farmácias completo
- [x] Frontend: FarmaciasAdminPage ligada à API real (listar, criar, editar, ativar/desativar)
- [x] Testar CRUD end-to-end

### 5. Acompanhamento com IA
- [x] Rever chatbotController/OCR existente
- [x] Definir que "acompanhamento" significa → **registo do comportamento dos clientes**: o que mais fazem, o que mais compram, recursos mais usados (decisão do utilizador 2026-12-17)
- [x] Implementar + testar fluxo com IA

## Concluído recentemente

### Botão de ações (⋯) da tabela de farmácias não abria + coluna "Responsável"
- **Início:** 2026-12-18 16:05
- **Conclusão:** 2026-12-18 16:20
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/FarmaciasAdminPage.tsx
- [x] Coluna "Responsável" já tinha sido removida no código (o browser do utilizador mostrava bundle stale — pedir hard refresh Ctrl+Shift+R)
- [x] Diagnóstico: o menu `absolute` abria no DOM mas ficava **recortado** pelo `overflow-x-auto`/`overflow-hidden` do cartão da tabela (especialmente na última linha) → parecia "botão morto"
- [x] Correção: dropdown em `position: fixed` posicionado pelo `getBoundingClientRect()` do botão (abre para cima se faltar espaço em baixo), overlay `z-40` + menu `z-50`
- [x] Verificação: `tsc --noEmit` OK, `vite build` OK, QA browser — cabeçalhos sem "Responsável", menu visível (144×74), Editar abre o modal, 0 erros de console

### Logo a aparecer preta no browser do utilizador
- **Início:** 2026-12-17 18:40
- **Conclusão:** 2026-12-17 18:55
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/{AdminLayout.tsx, LoginAdminPage.tsx}
- [x] Diagnóstico: ficheiros no disco corretos (PNG 856×235, alpha OK), dev (:5173) e preview (:4173) enviam bytes certos + MIME correto, JPG sRGB (não CMYK), sem CSS com `filter`, Chrome renderiza bem em 3 configs (headless, system Chrome, headed+GPU) — causa provável: **cache do browser com cópia corrompida/antiga** (ficheiros reescritos às 17:53; o 304/ETag mantém a cópia má)
- [x] Cache-busting `?v=1` em todas as `<img>` (sidebar, topbar, login) → força fetch novo
- [x] `tsc` + `npm run build` OK; QA: logo branca renderizada, amostra de pixeis centro=(255,255,255,234), 0 erros de console

### Login redesenhado
- **Início:** 2026-12-17 13:45
- **Conclusão:** 2026-12-17 13:55
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/LoginAdminPage.tsx
- [x] Painel de marca verde escuro (`#0F2E23`) com logo branca, headline e lista de benefícios; fundo claro à direita com formulário em card
- [x] Botão "Entrar" verde (emerald) com spinner; labels uppercase; banner de sessão expirada e de erro
- [x] Toggle mostrar/ocultar palavra-passe funcional (antes era botão morto); removida checkbox "Mantenha-me conectado" decorativa
- [x] Testado: login E2E no browser OK, tsc limpo, 0 erros de console

### Dashboard redesenhado (mockup) + logo cuida+
- **Início:** 2026-12-17 13:00
- **Conclusão:** 2026-12-17 13:35
- **Estado:** concluído
- **Ficheiros:** frontend/public/{cuida-logo.png, cuida-logo-white.png, cuida-logo.jpg, cuida-simbolo.jpg} (novos), frontend/src/pages/admin/{AdminLayout.tsx, DashboardAdminPage.tsx, LoginAdminPage.tsx}, frontend/src/services/adminApi.ts, backend/src/modules/admin/routes.ts
- [x] Logos processadas (C# / System.Drawing): recorte + fundo transparente, versões verde e branca (856×235)
- [x] AdminLayout: sidebar escuro `#0F2E23` com logo branca, secção "Área administrativa", nav (Visão geral/Assistente IA/Farmácias/Utilizadores) com item ativo + dot, footer com utilizador/logout; topbar com breadcrumb "Administração / X" + chip "Equipa …"; mobile: logo no topbar + nav horizontal
- [x] Dashboard: cabeçalho "Centro de operações", 4 cartões (encomendas hoje c/ variação vs ontem, farmácias ativas c/ semana, estafetas, tempo médio), gráfico SVG de linha (7 dias, sem deps), card escuro "Requer atenção" ligando às páginas, tabela "Encomendas recentes" com badges de estado
- [x] Backend `GET /admin/dashboard` estendido: hoje/ontem, ativas/semana, estafetas, tempo médio (entregas), série7 dias (generate_series),6 recentes c/ farmácia/localidade/hora, requerAtenção; erros via logger
- [x] Login usa a logo branca (removido SVG placeholder)
- [x] Testado no browser: cartões com dados reais, 6 linhas, nav ativo correto, logo carregada, 0 erros de console; tsc + builds OK

### 401 → derrubar sessão e voltar ao login
- **Início:** 2026-12-17 12:35
- **Conclusão:** 2026-12-17 12:45
- **Estado:** concluído
- **Ficheiros:** frontend/src/services/adminApi.ts, frontend/src/pages/admin/LoginAdminPage.tsx
- [x] `apiFetch` central: qualquer 401 limpa `admin_token`/`admin_usuario` e redireciona p/ `/admin/login?expirada=1`
- [x] Login usa `fetch` puro (401 = senha errada, não sessão expirada)
- [x] Banner "Sessão expirada" na página de login via `?expirada=1`
- [x] Fix: `replaceAll` tinha convertido o `fetch` do próprio helper em `apiFetch` → recursão infinita ("Maximum call stack size exceeded")
- [x] Testado E2E: token inválido → redirect, banner visível, localStorage limpo, re-login OK; fluxo normal sem regressões; tsc limpo

### Acompanhamento com IA (admin: relatório + chat)
- **Início:** 2026-12-17 11:45
- **Conclusão:** 2026-12-17 12:20
- **Estado:** concluído
- **Ficheiros:** backend/src/modules/admin/acompanhamento.ts (novo), backend/src/modules/admin/routes.ts, backend/src/modules/chatbot/{chatbotController.ts, services/aiService.ts}, backend/scripts/seed-acompanhamento.js (novo), frontend/src/pages/admin/{AcompanhamentoAdminPage.tsx (novo), AdminLayout.tsx}, frontend/src/routes/index.tsx, frontend/src/services/adminApi.ts
- [x] Revisão chatbot: `console.error` → `logger`; modelos descontinuados (`gemini-pro`) → `gemini-2.5-flash` (override `GEMINI_MODEL`); retry com backoff p/ 429/503 (Gemini instável)
- [x] Seed de teste: 1 farmácia, 5 clientes, 10 produtos, 25 encomendas (60 dias) — `scripts/seed-acompanhamento.js` (idempotente)
- [x] `GET /admin/acompanhamento` — métricas agregadas (top produtos, top clientes, status, mês, dia)
- [x] `POST /admin/acompanhamento/relatorio` — relatório em markdown com IA (adminAuth + logger)
- [x] `POST /admin/acompanhamento/chat` — chat com contexto dos dados injetado no servidor (zod validado, adminAuth — sem vazar dados a rota pública /chatbot)
- [x] Página admin "IA": cards, top produtos/clientes, botão relatório, chat; nav "IA" no AdminLayout
- [x] Testado E2E no browser: métricas (25 encomendas/5 clientes/10 produtos/R$654.30), relatório gerado, chat respondeu com dado real ("Dipirona 500mg, 13 unidades"); 0 erros de console
- [x] Verificado: tsc backend/frontend + builds OK

### Cadastro/CRUD de farmácias (validação + E2E)
- **Início:** 2026-12-17 11:15
- **Conclusão:** 2026-12-17 11:35
- **Estado:** concluído
- **Ficheiros:** backend/src/middleware/validate.ts (novo), backend/src/modules/admin/farmaciasSchemas.ts (novo), backend/src/modules/admin/routes.ts, backend/package.json (zod), frontend/src/services/adminApi.ts, frontend/src/pages/admin/{Farmacias,Usuarios}AdminPage.tsx
- [x] Decisão: registo de farmácias **só via admin** (sem self-service)
- [x] Middleware `validate(schema)` com zod (body e params) — regra AGENTS #4; 400 com msg em português + `logger.warn`
- [x] Schemas farmácias: obrigatórios, CNPJ 14 dígitos (strip não-dígitos), CEP 8, email/telefone opcionais formatados, PUT exige `ativa: boolean`, `:id` numérico
- [x] POST/PUT/DELETE com logs `logger.info/warn/error`; respostas 500 sem vazar `error.message`
- [x] adminApi: atualizar/excluir farmácia passam a propagar `error.error` do servidor; banner de erro limpo no início de cada ação
- [x] Testado E2E no browser: CNPJ inválido→400, criar→linha na tabela, editar, excluir, CNPJ duplicado→400; 0 erros inesperados no console
- [x] Verificado: `tsc --skipLibCheck` no backend OK

### Terminar o admin
- **Início:** 2026-12-17 10:45
- **Conclusão:** 2026-12-17 11:10
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/AdminLayout.tsx (novo), routes/index.tsx, DashboardAdminPage.tsx, UsuariosAdminPage.tsx, FarmaciasAdminPage.tsx, context/AuthContext.tsx, index.html
- [x] Decisão: navegação só com as 3 páginas existentes (encomendas/entregas sem backend ainda)
- [x] AdminLayout partilhado: header com nav (Dashboard/Usuários/Farmácias) + botão Sair; nav inferior no mobile
- [x] Rotas `/admin/*` aninhadas no layout; removidos cabeçalhos/botões de nav duplicados e mortos das páginas
- [x] Estados loading/erro/vazio consistentes (dashboard ganhou spinner, erro e botão Atualizar funcional; quick actions viraram Links reais)
- [x] Fix: AuthContext restaura sessão de forma síncrona — deep link p/ `/admin/usuarios` já não saltava para o dashboard
- [x] Favicon inline (remove 404 no console)
- [x] Verificado: tsc limpo, vite build OK, QA browser — login → 3 rotas → logout → redirect, 0 erros de console

### Logs coloridos
- **Início:** 2026-12-16 21:58
- **Conclusão:** 2026-12-16 22:00
- **Estado:** concluído
- **Ficheiros:** backend/src/utils/logger.ts, middleware/requestLogger.ts
- [x] Cores ANSI por nível (default on; NO_COLOR=1 ou LOG_COLOR=0 desativa)
- [x] Verde p/ requests 2xx-3xx (`logger.ok`), amarelo 4xx, vermelho 5xx
- [x] Paleta: DEBUG cinza, INFO ciano, OK verde, WARN amarelo, ERROR vermelho
- [x] Limpeza de 5 instâncias órfãs ts-node-dev (causa dos EADDRINUSE)
- [x] Verificado: health 200 verde, login 401 amarelo, 404 amarelo

## Concluído recentemente

### Logs de depuração (backend)
- **Início:** 2026-12-16 21:28
- **Conclusão:** 2026-12-16 21:30
- **Estado:** concluído
- **Ficheiros:** backend/src/utils/logger.ts, middleware/requestLogger.ts, middleware/errorHandler.ts, server.ts, db/index.ts, middleware/adminAuth.ts, modules/auth/routes.ts, modules/admin/routes.ts, .env.example, AGENTS.md
- [x] Logger util com níveis (LOG_LEVEL env)
- [x] Middleware requestLogger (método, path, status, duração)
- [x] Error handler central sem vazar stack em prod
- [x] pool.on('error') no db
- [x] Logs de falha auth (sem tokens/senhas)
- [x] Fix: import adminAuth, bcrypt no login, JWT_SECRET sem fallback, senhas hash no admin
- [x] Verificação (tsc build)

### Password admin + fixes backend
- **Início:** 2026-12-16 21:40
- **Conclusão:** 2026-12-16 21:55
- **Estado:** concluído
- **Ficheiros:** backend/.env, server.ts, middleware/adminAuth.ts, chatbotController.ts, db (usuarios)
- [x] Password forte na BD (admin@cuida.app, bcrypt) + SUPERADMIN_PASSWORD
- [x] DATABASE_URL → pooler IPv4 `aws-0-eu-west-1` (fix ENOTFOUND)
- [x] `import 'dotenv/config'` primeiro (env carregava depois do pool)
- [x] adminAuth: catch em falta, lógica superadmin/admin, initAdmin via env
- [x] chatbot: OCR lazy (crash no boot resolvido)
- [x] JWT_SECRET forte gerado
- [x] Verificado: health/db OK, login → token superadmin

### Fix "React is not defined" + setup frontend
- **Início:** 2026-12-16 22:05
- **Conclusão:** 2026-12-16 22:15
- **Estado:** concluído
- **Ficheiros:** frontend/vite.config.ts, tsconfig.json, vite-env.d.ts, main.tsx, pages/admin/*, services/index.ts
- [x] vite.config.ts com @vitejs/plugin-react (JSX automatic runtime)
- [x] tsconfig.json (jsx: react-jsx, strict)
- [x] main.tsx com AuthProvider + BrowserRouter; removido index.tsx duplicado
- [x] FarmaciasAdminPage reescrito (JSX corrompido); branding brocolis→cuida+
- [x] Fix tipos: Pencil icon, token guards, FormEvent cast, err:any, dup exports
- [x] Verificado: tsc limpo, vite build OK, preview renderiza sem erros React

### Portas Vite por persona
- **Início:** 2026-12-16 22:18
- **Conclusão:** 2026-12-16 22:25
- **Estado:** concluído
- **Ficheiros:** frontend/vite.shared.ts, vite.{config,admin,farmacia,estafeta}.config.ts, package.json, routes/index.tsx, vite-env.d.ts
- [x] admin=5173, farmacia=5174, cliente=5175 (default `npm run dev`), estafeta=5176
- [x] `VITE_PERSONA` define rota inicial `/` → `/{persona}`
- [x] Proxy `/api` → `localhost:3000` em todas as configs
- [x] Mortos 2 processos node órfãos (vite dev/preview antigos) que ocupavam 5173
- [x] Verificado: dev:admin sobe em 5173

### Dashboard: count de clientes
- **Início:** 2026-12-16 22:40
- **Conclusão:** 2026-12-16 22:45
- **Estado:** concluído
- **Ficheiros:** backend/src/modules/admin/routes.ts, frontend/src/pages/admin/DashboardAdminPage.tsx, frontend/src/pages/admin/LoginAdminPage.tsx
- [x] `totalUsuarios` filtra `tipo = 'cliente'` (antes contava admin)
- [x] Card renomeado para "Clientes"
- [x] LoginAdminPage: navigate para /admin/dashboard após login + redirect se já autenticado
- [x] Verificado: dashboard retorna totalUsuarios=0 via proxy

### .gitignore para CI/CD
- **Início:** 2026-12-16 23:00
- **Conclusão:** 2026-12-16 23:05
- **Estado:** concluído
- **Ficheiros:** .gitignore (raiz)
- [x] Artefactos de testes/coverage (jest, vitest, playwright, cypress)
- [x] Caches (.turbo, .cache, .eslintcache, tsbuildinfo)
- [x] Deploy (.vercel, .netlify), supabase/.temp, logs
- [x] `.env*` ignorados com exceção `!.env.example`
- [x] Ficheiro `nul` (artefacto Git Bash) adicionado ao ignore + removido do working tree

### Logo alinhada no login
- **Início:** 2026-12-17 23:10
- **Conclusão:** 2026-12-17 23:15
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/LoginAdminPage.tsx
- [x] Removido `justify-between` do painel lateral
- [x] Agrupado logo + conteúdo + rodapé em container flex com espaçamento (`mb-12`, `flex-1`, `mt-12`)
- [x] Logo alinhada com o texto abaixo

### Logo cortada à direita
- **Início:** 2026-12-17 23:20
- **Conclusão:** 2026-12-17 23:25
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/LoginAdminPage.tsx
- [x] Removido `overflow-hidden` do painel lateral (cortava a imagem à direita)
- [x] Logo agora renderiza por completo

### Auto-registro de estafetas
- **Início:** 2026-12-17 23:50
- **Conclusão:** 2026-12-18 00:05
- **Estado:** concluído
- **Ficheiros:** backend/src/modules/auth/routes.ts, frontend/src/pages/estafeta/{Registro,Login}EstafetaPage.tsx (novos), routes/index.tsx, admin/EstafetasAdminPage.tsx, services/adminApi.ts, backend/src/modules/admin/routes.ts
- [x] Backend: POST /api/auth/register público (só tipo=estafeta, bcrypt hash, logger)
- [x] Frontend: RegistroEstafetaPage (validação senha, confirmação, toggle mostrar senha)
- [x] Frontend: LoginEstafetaPage (verifica tipo=estafeta, localStorage estafeta_token/usuario)
- [x] Rotas: /estafeta/login, /estafeta/registro
- [x] Admin: EstafetasAdminPage simplificado (só listagem + toggle ativo, sem criar/editar/excluir)
- [x] Backend admin: GET estafetas, PUT estafetas/:id (só ativo) — removido POST/DELETE
- [x] adminApi: remove createEstafeta/deleteEstafeta
- [x] Verificação: tsc backend/frontend OK

### Utilizadores (redesign mockup)
- **Início:** 2026-12-18 00:10
- **Conclusão:** 2026-12-18 00:15
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/UsuariosAdminPage.tsx
- [x] 3 cartões: total, ativos, inativos
- [x] Filtros: Todos/Ativos/Inativos + busca + botão Filtros
- [x] Tabela: Utilizador (avatar+nome+email), Função (badge por tipo), Estado (ativo/inativo com ícone), Criado em, Ações (menu dropdown placeholder)
- [x] Paginação visual (desativada por enquanto)
- [x] Removidos: sidebar de criação, formulário de edição inline (botão "Convidar utilizador" placeholder)
- [x] Verificação: tsc OK

### Marcas (CRUD frontend mock)
- **Início:** 2026-12-18 00:20
- **Conclusão:** 2026-12-18 00:25
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/MarcasAdminPage.tsx (novo), routes/index.tsx, AdminLayout.tsx
- [x] Página Marcas conforme padrão: 3 cartões (ativas/inativas/total), busca, modal criar/editar
- [x] Dados mock (Pfizer, Bayer, GSK, Novartis) — backend pendente
- [x] Rota `/admin/marcas` + nav item "Marcas" no AdminLayout
- [x] Verificação: tsc OK

### Encomendas (CRUD frontend mock)
- **Início:** 2026-12-18 00:50
- **Conclusão:** 2026-12-18 01:00
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/EncomendasAdminPage.tsx (novo), routes/index.tsx, AdminLayout.tsx
- [x] 4 cartões: Pendentes, Em trânsito, Entregues, Total
- [x] Filtros: Todas/Pendentes/Em trânsito/Entregues + busca
- [x] Tabela: ID, Cliente, Farmácia, Estafeta, Total (Kz), Estado (badge colorido), Data
- [x] Dados mock com 5 encomendas — backend pendente
- [x] Rota `/admin/encomendas` + nav item "Encomendas" no AdminLayout
- [x] Removidos: Marcas e Finanças do menu (mantido Farmácias + Estafetas)
- [x] Verificação: tsc OK

*(vazio — entradas concluídas são arquivadas aqui por 7 dias)*
- **Conclusão:** 2026-12-18 00:40
- **Estado:** concluído
- **Ficheiros:** frontend/src/pages/admin/FinancasAdminPage.tsx (novo), routes/index.tsx, AdminLayout.tsx
- [x] 4 cartões: Receitas, Despesas, Comissão (10%), Saldo (formatado em Kz)
- [x] Filtros: Todas/Receitas/Despesas + busca + botão Filtros
- [x] Tabela: Descrição+ID, Tipo, Valor, Comissão 10%, Líquido (valor - comissão), Data, Estado
- [x] Dados mock com comissão calculada (30.000 → 3.000 comissão, 27.000 líquido)
- [x] Rota `/admin/financas` + nav item "Finanças" no AdminLayout
- [x] Verificação: tsc OK

*(vazio — entradas concluídas são arquivadas aqui por 7 dias)*
