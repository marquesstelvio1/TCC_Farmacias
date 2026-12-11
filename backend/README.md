# Backend - Sistema de Gestão de Farmácias

## Health Check Endpoints

### `GET /health`
Health check rápido - retorna status básico

**Resposta:**
```json
{
  "status": "healthy",
  "timestamp": "2026-12-11T11:44:30.463Z",
  "service": "backend",
  "uptime": 123.45
}
```

### `GET /health/detailed`
Health check detalhado - inclui verificação de componentes

**Resposta:**
```json
{
  "status": "healthy",
  "timestamp": "...",
  "service": "backend",
  "version": "1.0.0",
  "checks": {
    "server": "up",
    "database": "pending",
    "redis": "pending"
  },
  "memory": {...},
  "uptime": 123.45
}
```

### `GET /health/database`
Verificação de conexão com database

### `GET /status`
Status geral da aplicação

## Scripts NPM

```bash
npm run dev      # Desenvolvimento TypeScript
npm run health   # Server de health check (Node.js)
npm run build    # Build TypeScript
npm run start    # Start produção
npm run test     # Executar testes
```

## Tecnologias

- Express.js
- TypeScript
- Drizzle ORM
- PostgreSQL
- JWT
- Bcrypt