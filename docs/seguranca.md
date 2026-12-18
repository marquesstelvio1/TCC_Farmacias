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
| `adminAuth.ts` | Verifica JWT no header `Authorization: Bearer` e valida `tipo` (`admin` ou `superadmin` com e-mail verificado). Injeta `req.user = { id, email, tipo }`. |
| `rateLimiter.ts` | `express-rate-limit` com janelas e limites configuráveis por env (`globalLimiter`, `authLimiter`, `adminLimiter`, `pagamentosLimiter`). |
| `validate.ts` | Helper de validação de payloads (`body`, `params`, `query`) via Zod antes dos controllers. |
| `upload.ts` | Multer em memória com `fileFilter` de imagens, validação de magic bytes e limite de tamanho (5 MB). |
| `requestLogger.ts` / `errorHandler.ts` | Registo estruturado de pedidos e tratamento centralizado de erros sem expor stack traces. |

Ordem de aplicação no `backend/src/server.ts` e `backend/src/routes.ts`:

```ts
app.set('trust proxy', 1);
// Redirecionamento HTTPS em produção / FORCE_HTTPS=true
app.use(helmet({ hsts: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false }));
app.use(cors({ origin: allowedOrigins, methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'], credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', globalLimiter);
routes.use('/auth', authLimiter, authRoutes);
routes.use('/pagamentos', pagamentosLimiter, pagamentosRoutes);
routes.use('/admin', adminLimiter, adminRoutes);
```

## 2. HTTPS e CORS

- **HTTPS**: em produção (`NODE_ENV=production`) ou com `FORCE_HTTPS=true`, pedidos HTTP recebidos atrás de proxy (`x-forwarded-proto !== 'https'`) são redirecionados com `301` para `https://`, e o `helmet` ativa `Strict-Transport-Security` (HSTS, 1 ano, `includeSubDomains`, `preload`).
- **CORS**: origem restrita a `ALLOWED_ORIGINS` (env, lista separada por vírgulas; em desenvolvimento usa apenas as portas locais `5173–5176` das personas). Pedidos de origens não autorizadas são bloqueados e registados em log.
- Métodos permitidos explícitos: `GET, POST, PUT, PATCH, DELETE, OPTIONS`; headers permitidos: `Content-Type, Authorization`.

## 3. Rate Limiting

Implementado em `backend/src/middleware/rateLimiter.ts` com `standardHeaders: true` e `legacyHeaders: false`:

- **Global (`/api`)**: `RATE_LIMIT_MAX` = 300 req / 15 min por IP.
- **Auth (`/api/auth/*`)**: `AUTH_RATE_LIMIT_MAX` = 10 req / 15 min por IP — mitiga brute force.
- **Admin (`/api/admin/*`)**: `ADMIN_RATE_LIMIT_MAX` = 120 req / 15 min por IP.
- **Pagamentos (`/api/pagamentos/*`)**: `PAGAMENTOS_RATE_LIMIT_MAX` = 30 req / 15 min por IP.
- Store em memória para MVP; migrar para Redis se escalar horizontalmente.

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

- Todas as rotas passam por `adminLimiter` e `router.use(adminAuth)` na raiz de `backend/src/modules/admin/routes.ts` (defesa em profundidade: nenhuma sub-rota fica exposta mesmo que falte o middleware individual).
- Parâmetros `:id` validados com `idParamSchema` (`^\d+$`) e payloads de escrita validados com Zod (`createUsuarioSchema`, `updateUsuarioSchema`, `updateEstafetaSchema`, `createFarmaciaSchema`, `updateFarmaciaSchema`, `marcaSchema`, `transacaoSchema`, etc.).
- Senhas criadas via admin (utilizadores e credenciais automáticas de farmácias) são sempre hasheadas com `bcrypt.hash(senha, 12)` antes do `INSERT`.
- O `SUPERADMIN_ID` (`0`) não pode ser alterado nem excluído por API.

### Proteção contra SQL Injection

- Todas as consultas `pool.query(...)` e `client.query(...)` no backend utilizam exclusivamente **queries parametrizadas** (`$1, $2, ...`), sem concatenação nem interpolação de input do utilizador em strings SQL.
- Os parâmetros de rota (`idParamSchema`) e de query (`marcasQuerySchema`, `transacoesQuerySchema`) são validados e tipados via Zod antes de chegarem aos controllers.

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
