# Sistema de Gestão de Farmácias

Sistema completo para gestão de farmácias com integração de estafetas, pagamentos e chatbot IA.

## Estrutura do Projeto

```
├── backend/                # API REST com Node.js/TypeScript
│   ├── src/
│   │   ├── db/             # Pool PostgreSQL (pg)
│   │   ├── middleware/     # Auth, autorização, upload, rate limit
│   │   ├── modules/        # Módulos: auth, produtos, encomendas, pagamentos, entregas, farmacias, chatbot, admin
│   │   ├── routes.ts       # Rotas da API (montadas em /api)
│   │   └── server.ts       # Entrada da aplicação
│   └── package.json
│
├── frontend/              # Aplicação React com Vite
│   ├── src/
│   │   ├── pages/          # Páginas por perfil (cliente, farmácia, estafeta, admin)
│   │   ├── components/     # Componentes reutilizáveis
│   │   ├── services/       # Chamadas à API
│   │   └── routes/         # Configuração de rotas
│   └── package.json
│
├── supabase/              # Config CLI + migrations versionadas
│   └── migrations/        # Schema + RLS (Row Level Security)
│
├── docs/                  # Documentação
│   ├── seguranca.md       # Arquitetura de segurança
│   ├── checklist.md       # Checklist de alterações (obrigatório p/ agentes)
│   ├── requisitos/
│   ├── diagramas/
│   ├── relatorio/
│   └── manual-utilizador/
│
├── tests/                 # Planos de teste
├── AGENTS.md              # Regras de implementação para agentes
├── .gitignore
├── package.json           # Workspace raiz
└── README.md
```

## Tecnologias

- **Backend**: Node.js, TypeScript, Express, PostgreSQL (`pg`), JWT, Bcrypt
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, React Router, lucide-react
- **Base de dados**: Supabase (Postgres) com RLS
- **Documentação**: `AGENTS.md` (regras) + `docs/` (segurança, checklist, requisitos)

## Desenvolvimento

```bash
# Backend (porta 3000)
cd backend && npm run dev

# Frontend (vite)
cd frontend && npm run dev

# Testes
cd backend && npm test
cd frontend && npm test
```

> Antes de contribuir, leia `AGENTS.md` e registe a tarefa em `docs/checklist.md`.

## Health Check

```bash
curl http://localhost:3000/api/health/db
```
