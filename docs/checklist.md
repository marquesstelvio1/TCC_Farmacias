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

### 1. Terminar o admin
- [ ] Definir páginas em falta (encomendas, entregas, produtos?)
- [ ] Navegação/sidebar entre páginas admin + logout
- [ ] Estados loading/erro consistentes em todas as páginas
- [ ] Testar todas as rotas `/admin/*`

### 2. Fluxo de cadastro de farmácias
- [ ] Definir: registo self-service ou só via admin?
- [ ] Backend: endpoint(s) de registo de farmácia
- [ ] Frontend: página `/farmacia` com formulário de cadastro
- [ ] Validação de inputs + tratamento de erros

### 3. Testar o fluxo de farmácias
- [ ] Login persona farmacia (:5174)
- [ ] Fluxo completo cadastro → aprovação → gestão

### 4. CRUD total de farmácias
- [ ] Backend: GET/POST/PUT/DELETE farmácias completo
- [ ] Frontend: FarmaciasAdminPage ligada à API real (listar, criar, editar, ativar/desativar)
- [ ] Testar CRUD end-to-end

### 5. Acompanhamento com IA
- [ ] Rever chatbotController/OCR existente
- [ ] Definir que "acompanhamento" significa (chat no cliente? alertas?)
- [ ] Implementar + testar fluxo com IA

## Concluído recentemente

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

*(vazio — entradas concluídas são arquivadas aqui por 7 dias)*
