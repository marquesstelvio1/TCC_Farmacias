# Sistema de Gestão de Farmácias

Sistema completo para gestão de farmácias com integração de estafetas, pagamentos e chatbot IA.

## Estrutura do Projeto

```
├── backend/                # API REST com Node.js/TypeScript
│   ├── src/
│   │   ├── config/         # Configurações do ambiente
│   │   ├── db/             # Schema e migrations do banco
│   │   ├── middlewares/    # Auth, validação, tratamento de erros
│   │   ├── modules/        # Módulos: auth, produtos, encomendas, pagamentos, entregas, farmacias, chatbot, admin
│   │   ├── utils/          # Helpers: frete, QR code, PDF, emails
│   │   ├── routes.ts       # Rotas da API
│   │   └── server.ts       # Entrada da aplicação
│   └── package.json
│
├── frontend/              # Aplicação React com Vite
│   ├── src/
│   │   ├── pages/          # Páginas por perfil (cliente, farmácia, estafeta, admin)
│   │   ├── components/     # Componentes reutilizáveis
│   │   ├── services/       # Chamadas à API
│   │   ├── hooks/          # Hooks personalizados
│   │   ├── context/        # Contexto de sessão e carrinho
│   │   └── routes/         # Configuração de rotas protegidas
│   └── package.json
│
├── docs/                  # Documentação
│   ├── requisitos/
│   ├── diagramas/
│   ├── relatorio/
│   └── manual-utilizador/
│
├── tests/                 # Planos de teste
├── .env.example           # Exemplo de variáveis de ambiente
├── .gitignore
├── package.json           # Workspace raiz
└── README.md
```

## Tecnologias

- **Backend**: Node.js, TypeScript, Express, Drizzle ORM, PostgreSQL
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, React Router
- **Auth**: JWT, Bcrypt
- **Infra**: Docker, Nginx (produção)

## Desenvolvimento

```bash
# Instalar dependências
npm install

# Desenvolvimento backend
npm run backend

# Desenvolvimento frontend
npm run dev

# Build completo
npm run build
```

## Contribuição

1. Fork do projeto
2. Criar branch para feature (`git checkout -b feature/NOME`)
3. Commitar mudanças (`git commit -m 'feat: NOME'`)
4. Push (`git push origin feature/NOME`)
5. Abrir Pull Request

## Health Check Endpoints

O backend expõe os seguintes endpoints de health:

```bash
# Health check básico
curl http://localhost:3000/health

# Health check detalhado
curl http://localhost:3000/health/detailed

# Health check de database
curl http://localhost:3000/health/database
```

### Endpoints Disponíveis

| Endpoint | Descrição | Status |
|----------|-----------|--------|
| `GET /health` | Health check rápido | ✅ |
| `GET /health/detailed` | Health check completo | ✅ |
| `GET /health/database` | Verificação conexão DB | ✅ |
| `GET /status` | Status da aplicação | ✅ |
