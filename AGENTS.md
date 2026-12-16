# AGENTS.md — Regras do Projeto cuida+

Regras obrigatórias para qualquer agente (ou humano) que altere este repositório. Leia antes de implementar qualquer feature.

## Estrutura do projeto

- `frontend/` — React 18 + TypeScript + Vite + Tailwind CSS + react-router-dom + zustand + supabase-js
- `backend/` — Express + TypeScript + `pg` (Pool direto) + jsonwebtoken + bcrypt + drizzle-orm
- `supabase/migrations/` — SQL versionado; novas mudanças de schema/RLS vão aqui
- `docs/` — toda a documentação (`seguranca.md`, `checklist.md`, `requisitos/`, `diagramas/`, `relatorio/`, `manual-utilizador/`)
- `tests/` — testes (jest + supertest no backend; vitest no frontend)

## Stack e convenções

- Domínio em **português** (`encomendas`, `produtos`, `farmacias`, `estafeta`), código em inglês onde idiomático.
- Backend: handlers async com `try/catch` → `res.status(5xx).json({ error: message })`. Queries sempre parametrizadas (`$1, $2...`) — **nunca** concatenar input em SQL.
- Logs: usar `utils/logger.ts` (`logger.debug/info/warn/error`), nunca `console.log` solto. Nível via `LOG_LEVEL` (debug/info/warn/error; default `debug` em dev, `info` em prod). **Nunca** logar passwords, tokens, JWT ou dados pessoais sensíveis.
- Frontend: componentes funcionais, Tailwind para estilo, ícones via `lucide-react` (**nunca emojis** na UI).
- Design mobile-first: base em `max-w-md`, expandir com breakpoints para desktop. Navegação inferior no mobile, header horizontal no desktop.

## Segurança — regras invioláveis

Detalhe completo em `docs/seguranca.md`. Resumo:

1. **Segredos**: nunca commitar `.env` ou credenciais. `.env.example` só com placeholders. `JWT_SECRET` é obrigatório via env — **proibido** fallback tipo `'default_secret'`.
2. **Auth**: toda rota não pública passa por `auth` (JWT Bearer) e depois `authorize(...roles)`. Rotas `/admin/*` → `authorize('admin')` apenas. `/pagamentos/*` → `auth` + ownership check (`encomenda.usuario_id === req.user.id`).
3. **Senhas**: sempre `bcrypt.hash(senha, 12)` antes de gravar; nunca plaintext, nunca em logs/respostas.
4. **Validação**: todo body/params de escrita validado (zod ou express-validator) antes do controller.
5. **Rate limit**: endpoints de auth e pagamentos têm limite restrito; não remover limiters existentes.
6. **Headers**: `helmet()` sempre ativo; CORS só com origens de `ALLOWED_ORIGINS`, nunca `*` com credentials.
7. **RLS**: tabela nova ou alterada → incluir `ENABLE ROW LEVEL SECURITY` + policies na mesma migration. Nunca `USING (true)` em tabelas com dados privados.
8. **Ownership**: recurso do utilizador (encomendas, entregas, perfil) filtra sempre por `req.user.id` — nunca confiar em IDs do body sem verificar.
9. **Uploads**: usar `middleware/upload.ts` (multer memoryStorage + fileFilter + limite). Validar magic bytes se armazenar.
10. **Pagamentos**: valores recalculados no servidor a partir de `itens_encomenda`; nunca aceitar `total`/`valor` do cliente.
11. **Logs**: usar sempre `utils/logger.ts` (`logger.debug/info/warn/error`) — nunca `console.log` solto no backend. Nível via `LOG_LEVEL` (default `debug` em dev, `info` em prod). Em rotas críticas (auth, pagamentos, admin) registar: tentativa falhada (debug/warn), sucesso (info), erro interno (error com stack). **Nunca** logar passwords, tokens JWT, headers `Authorization` ou dados pessoais sensíveis.

## Logs e depuração

- Backend já tem instrumentação base: `requestLogger` (método/path/status/duração por request), `errorHandler` (erros não tratados → log + resposta genérica) e `pool.on('error')` no PostgreSQL.
- Ao criar módulos/rotas novas: importar `logger` e cobrir os pontos acima. Erros em `catch` de controllers → `logger.error('contexto', error)` antes de responder.
- Frontend: `console.error` aceitável para erros de UI; remover `console.log` de debug antes de commit.
- Para reproduzir bugs: pedir ao utilizador o output do backend (nível `debug`) em vez de adivinhar.

## Checklist obrigatório

**Todo agente DEVE:**

1. Ler `docs/checklist.md` no início de cada sessão/tarefa.
2. Registar a tarefa ativa no checklist (Início + Tarefa) antes de alterar código.
3. Atualizar o checklist ao concluir (Conclusão + Estado) e limpar entradas >7 dias.
4. Ser **conciso e direto**: respostas curtas, sem repetir contexto, sem explicações desnecessárias.
5. **Poupar tokens**: não reler ficheiros já lidos, não fazer buscas redundantes, agrupar tool calls independentes, evitar blocos de código longos no output quando o diff já mostra.

## Antes de fazer commit

- [ ] Sem segredos, `.env` ou dados reais no diff
- [ ] Rotas novas têm middleware de auth/role adequado
- [ ] Queries parametrizadas
- [ ] Migration inclui RLS quando toca tabelas
- [ ] `npm run build` passa no backend; `npm run dev` sem erros no frontend
- [ ] Sem `console.log` de debug esquecidos; erros logados via `logger`
- [ ] Mensagem de commit descreve o "porquê", em português ou inglês consistente com `git log`

## Comandos úteis

```bash
# backend
cd backend && npm run dev        # ts-node-dev
cd backend && npm run build      # tsc
cd backend && npm test           # jest

# frontend — uma porta por persona (vite.shared.ts + vite.*.config.ts)
cd frontend && npm run dev            # cliente   → :5175
cd frontend && npm run dev:admin      # admin     → :5173
cd frontend && npm run dev:farmacia   # farmacia  → :5174
cd frontend && npm run dev:estafeta   # estafeta  → :5176
cd frontend && npm run build

# supabase
supabase migration new <nome>    # nova migration em supabase/migrations/
```

## Não fazer

- Não criar endpoints que contornem RLS ou exponham dados de outros utilizadores.
- Não usar `eval`, `innerHTML` com dados externos, ou `dangerouslySetInnerHTML` sem sanitização.
- Não adicionar dependências sem verificar se já existe equivalente no projeto.
- Não commitar ficheiros de build (`dist/`, `node_modules/`).
