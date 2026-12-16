// Tipos globais para Chatbot/IA

declare namespace Chatbot {
  interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
  }

  interface ChatRequest {
    message: string;
    context?: string;
    history?: ChatMessage[];
  }

  interface ChatResponse {
    success: boolean;
    response: string;
    usage?: {
      provider: string;
    };
  }

  interface OcrResult {
    text: string;
    confidence: number;
    language: string;
    metadata?: {
      fileSize: number;
      mimeType: string;
    };
  }

  interface ProviderInfo {
    provider: string;
    googleApiKey: string;
    anthropicApiKey: string;
    maxFileSize: number;
    allowedTypes: string;
  }

  interface ExtractStructuredRequest {
    text: string;
    schema: Record<string, string>;
  }
}

export {};