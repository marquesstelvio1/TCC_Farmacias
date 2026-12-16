# Quick Start - Chatbot/IA

## Configuração Necessária

Antes de usar, adicione ao seu arquivo `.env`:

```bash
# Google AI (Gemini) - Prioridade
GOOGLE_API_KEY=sua_chave_api_google

# Anthropic AI
ANTHROPIC_API_KEY=sua_chave_api_anthropic

# Provedor padrão (opcional - auto detecta o disponível)
OCR_ENGINE=gemini
```

## Endpoints Disponíveis

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/chatbot/chat` | POST | Chat com IA |
| `/api/chatbot/extract-text` | POST | OCR de imagem/documento |
| `/api/chatbot/extract-structured` | POST | Extração de dados JSON |
| `/api/chatbot/detect-language` | POST | Detecção de idioma |
| `/api/chatbot/provider-info` | GET | Status dos provedores |

## Exemplos de Uso

### 1. Chat Simples

```bash
curl -X POST http://localhost:3000/api/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Qual o horário de funcionamento da farmácia?"}'
```

### 2. OCR de Imagem

```bash
curl -X POST http://localhost:3000/api/chatbot/extract-text \
  -F "file=@caminho/para/imagem.png"
```

### 3. Verificar Status

```bash
curl http://localhost:3000/api/chatbot/provider-info
```

## Como Obter as Chaves API

### Google Gemini
1. Acesse: https://makers.google.com/app/apikey
2. Clique em "Create API Key"
3. Ative a faturamento no Google Cloud

### Anthropic
1. Acesse: https://console.anthropic.com/
2. Crie conta e gere API key
3. Ative billing

## Fallback Automático

O sistema tenta primeiro Gemini, e se não estiver disponível, usa Anthropic.