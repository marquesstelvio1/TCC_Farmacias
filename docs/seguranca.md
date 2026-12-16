# Arquitetura de Segurança — cuida+

Documento superficial da estrutura de segurança do sistema. Serve como referência de alto nível; a implementação detalhada segue as regras definidas em `AGENTS.md`.

## Princípio geral

**Defense in depth**: cada camada protege independentemente. Um utilizador autenticado continua sujeito a regras de negócio, e a base de dados aplica RLS mesmo que a API falhe.

```
Cliente → CORS → Rate Limit → Helmet → Auth (JWT) → Role Guard → Validação → Controller → RLS (Postgres/Supabase)
```

## 1. Middlewares

Localização: `backend/src/middleware/`

| Ficheiro | Função |
|---|---|
| `auth.ts` | Verifica JWT no header `Authorization: Bearer`. Injeta `req.user = { id, email, tipo }`. |
| `authorize.ts` | Verifica `req.user.tipo` contra roles permitidas. Ex.: `authorize('admin')`, `authorize('cliente', 'farmacia')`. |
| `adminAuth.ts` | Mantido por compatibilidade — passa a delegar em `auth.ts` + `authorize('admin')`. |
| `rateLimiter.ts` | `express-rate-limit` com janela e limite configuráveis por env. |
| `validate.ts` | Helper para validação de payloads (zod). |
| `upload.ts` | Já existe — multer com fileFilter e limite de tamanho via env. |

Ordem de aplicação no `server.ts`:

```ts
app.use(helmet());
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', globalLimiter);
routes.use('/auth', authLimiter, authRoutes); // limite mais restrito
```

## 2. CORS

- Origem restrita a `ALLOWED_ORIGINS` (env, lista separada por vírgulas).
- `credentials: true` apenas se a sessão usar cookies; caso contrário, Bearer token no header.
- Métodos permitidos explícitos: `GET, POST, PUT, PATCH, DELETE, OPTIONS`.

## 3. Rate Limiting

- **Global**: ~300 req/15min por IP.
- **Auth (`/api/auth/*`)**: ~10 req/15min por IP — mitiga brute force.
- **Pagamentos**: ~30 req/15min por IP.
- Store em memória para MVP; migrar para Redis se escalar.

## 4. Sessão segura (JWT)

- **Access token**: JWT curto (15 min), assinado com `JWT_SECRET` (env obrigatório, sem fallback).
- **Refresh token**: JWT longo (7 dias) ou cookie `httpOnly; Secure; SameSite=Strict`, armazenado hasheado na tabela `refresh_tokens` (novo).
- Payload mínimo: `{ sub: userId, tipo, email }` — nunca dados sensíveis.
- `bcrypt` (cost ≥ 12) para senhas — nunca plaintext, nunca reversível.
- Logout invalida refresh token (revogação por tabela ou denylist).

## 5. RLS nativo Supabase

RLS fica na base de dados e complementa o backend — o backend liga à BD com a role `service_role` **ou** com um utilizador Postgres que respeita RLS. Decisão: manter `pg.Pool` com `DATABASE_URL` e **ativar RLS nas tabelas**, expondo apenas o necessário.

Padrão de policies por tabela (adicionar na migration `20240102_002_rls.sql`):

```sql
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;

-- utilizador só lê/edita o próprio perfil
CREATE POLICY "own_profile" ON usuarios
  FOR ALL USING (id = auth.uid()::int OR tipo = 'admin');

-- produtos: leitura pública; escrita só da farmácia dona ou admin
CREATE POLICY "produtos_read" ON produtos FOR SELECT USING (true);
CREATE POLICY "produtos_write" ON produtos FOR ALL
  USING (farmacia_id IN (SELECT id FROM farmacias WHERE proprietario_id = auth.uid()::int))
  WITH CHECK (...);
```

Nota: `auth.uid()` exige Supabase Auth; com Postgres puro usa-se uma função `current_user_id()` que lê `SET app.user_id`. Para o MVP com JWT próprio, a RLS serve como segunda barreira quando se usa Supabase client; o enforcement principal continua a ser o middleware da API.

Regras RLS por tabela:

| Tabela | SELECT | INSERT/UPDATE/DELETE |
|---|---|---|
| `usuarios` | próprio registo ou admin | próprio perfil; admin tudo |
| `farmacias` | públicas (ativas) | admin ou farmácia dona |
| `produtos` | públicos | farmácia dona ou admin |
| `encomendas` | dono da encomenda ou farmácia envolvida | cliente cria; farmácia/admin atualizam status |
| `itens_encomenda` | via encomenda | via encomenda |
| `pagamentos` | dono ou admin | sistema/farmácia |
| `entregas` | dono, estafeta atribuído ou admin | estafeta/admin |

## 6. Proteção de rotas

### Administrativas (`/api/admin/*`)

- Todas as rotas exigem `authorize('admin')`.
- **Bug atual**: `admin/routes.ts` importa `../middleware/adminAuth` mas o ficheiro está em `src/middleware/` — corrigir para `../../middleware/adminAuth`.
- Rotas de escrita admin também passam por rate limiter restrito e validação zod.
- Senhas criadas via admin devem ser hasheadas com bcrypt antes do INSERT.

### Pagamentos (`/api/pagamentos/*`)

- Toda a rota exige `auth` (cliente autenticado).
- O servidor valida que `encomenda_id` pertence ao `req.user.id` antes de qualquer operação.
- Nunca confiar em `valor`/`total` do body — recalcular no servidor a partir de `itens_encomenda`.
- Idempotência: chave de idempotência por encomenda para evitar cobrança dupla.
- Rate limit dedicado (ver §3).

### Demais rotas

- `produtos`, `farmacias`: GET público; escrita só com role adequada.
- `encomendas`: cliente autenticado; isolamento por `usuario_id`.
- `entregas`: estafeta autenticado com ownership check.

## 7. Variáveis de ambiente (backend)

```env
DATABASE_URL=...          # obrigatória
JWT_SECRET=...            # obrigatória, >= 32 chars, nunca com fallback
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
ALLOWED_ORIGINS=http://localhost:5173,https://app.exemplo.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300
AUTH_RATE_LIMIT_MAX=10
```

`.env` está no `.gitignore`. `.env.example` contém apenas placeholders.

## 8. Checklist de implementação (ordem sugerida)

1. `auth.ts` + `authorize.ts` (substitui `adminAuth` duplicado)
2. Corrigir import errado em `admin/routes.ts`
3. Implementar `/api/auth` (register/login/refresh/logout) com bcrypt + JWT
4. `helmet` + CORS por env + `express-rate-limit` no `server.ts`
5. Aplicar guards nas rotas (admin, pagamentos, encomendas, entregas)
6. Validação zod nos endpoints de escrita
7. Migration RLS (`20240102_002_rls.sql`)
8. Testes de segurança em `tests/` (JWT inválido, role errada, rate limit)
