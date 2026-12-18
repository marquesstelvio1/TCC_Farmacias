# Módulo Chatbot/IA

Este módulo fornece integração com IA generativa (Gemini e Anthropic) para a aplicação de farmácias.

## Funcionalidades

- **Chat com IA**: Assistente virtual para farmácias
- **OCR**: Extração de texto de imagens/documentos
- **Extração estruturada**: Extração de dados em formato JSON
- **Detecção de idioma**: Identificação automática do idioma do texto

## Configuração

### Variáveis de ambiente

Adicione ao seu `.env`:

```bash
# Google AI (Gemini) - Prioridade
GOOGLE_API_KEY=sua_chave_api_google

# Anthropic AI
ANTHROPIC_API_KEY=sua_chave_api_anthropic

# Provedor padrão (gemini, anthropic ou auto)
OCR_ENGINE=gemini

# Limite de upload
MAX_FILE_SIZE=10485760  # 10MB

# Tipos de arquivo permitidos
ALLOWED_FILE_TYPES=png,jpg,jpeg,pdf
```

### Obtenha suas chaves API

#### Google Gemini
1. Acesse: https://makers.google.com/app/apikey
2. Crie uma nova API key
3. Ative a faturamento no Google Cloud

#### Anthropic
1. Acesse: https://console.anthropic.com/
2. Crie uma conta e gere uma API key

## Endpoints

### POST /api/chatbot/chat
Envia uma mensagem ao chatbot

```json
{
  "message": "Qual a dispensação de taxas para o medicamento?",
  "context": "Farmácia XYZ - horário: 8h às 20h"
}
```

### POST /api/chatbot/extract-text
Extrai texto de uma imagem/documento

Forma multipart/form-data com campo `file`

Resposta:
```json
{
  "success": true,
  "data": {
    "text": "Texto extraído...",
    "confidence": 0.95,
    "language": "pt"
  }
}
```

### POST /api/chatbot/extract-structured
Extrai dados estruturados

```json
{
  "text": "Produto: Paracetamol 500mg - 1.800 Kz",
  "schema": {
    "produto": "string",
    "concentracao": "string",
    "preco": "number"
  }
}
```

### POST /api/chatbot/detect-language
Detecta o idioma de um texto

```json
{
  "text": "Bom dia, como posso ajudá-lo?"
}
```

Resposta:
```json
{
  "language": "pt",
  "text": "Bom dia, como posso ajudá-lo?"
}
```

### GET /api/chatbot/provider-info
Retorna informações sobre os provedores configurados

## Uso Programático

### Backend

```typescript
import { AIServiceFactory, OCRService, chatbotApi } from './index';

// Chat com IA
const aiService = AIServiceFactory.getService('auto');
const response = await aiService.generateResponse('Pergunta do cliente');

// OCR
const ocr = new OCRService();
const result = await ocr.extractText('data:image/png;base64,...');

// Extração estruturada
const data = await aiService.extractStructuredData(
  'Texto do cliente',
  { campo1: 'string', campo2: 'number' }
);
```

### Frontend

```typescript
import { chatbotApi } from './services/apiClient';

// Enviar mensagem ao chat
const response = await chatbotApi.chat({
  message: 'Qual o horário de funcionamento?',
  context: 'Farmácia XYZ'
});

// OCR de arquivo
const result = await chatbotApi.extractText(arquivoInput.files[0]);

// Verificar configuração
const info = await chatbotApi.getProviderInfo();
```

## Fallback Automático

O sistema usa o provedor configurado em `OCR_ENGINE`. Se não estiver configurado (`auto`), ele tenta:
1. Google Gemini (preferido)
2. Anthropic (backup)

Você pode forçar um provedor específico em cada chamada.

## Limites

- Tamanho máximo de arquivo: 10MB (configurável via `MAX_FILE_SIZE`)
- Tipos suportados: PNG, JPG, JPEG, PDF
- Tokens máximos por resposta: 4000 (configurável)

## Monitoramento

O endpoint `GET /api/chatbot/provider-info` retorna:

```json
{
  "provider": "gemini",
  "googleApiKey": "configurado",
  "anthropicApiKey": "não configurado",
  "maxFileSize": 10485760,
  "allowedTypes": "png,jpg,jpeg,pdf"
}
```