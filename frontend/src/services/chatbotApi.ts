/**
 * API Client para o Chatbot/IA
 */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  message: string;
  context?: string;
  history?: ChatMessage[];
}

export interface ChatResponse {
  success: boolean;
  response: string;
  usage?: {
    provider: string;
  };
}

export interface OcrResult {
  text: string;
  confidence: number;
  language: string;
  metadata?: {
    fileSize: number;
    mimeType: string;
  };
}

export interface ProviderInfo {
  provider: string;
  googleApiKey: string;
  anthropicApiKey: string;
  maxFileSize: number;
  allowedTypes: string;
}

export interface ExtractStructuredRequest {
  text: string;
  schema: Record<string, string>;
}

export interface ExtractStructuredResponse {
  success: boolean;
  data: any;
}

export interface DetectLanguageRequest {
  text: string;
}

export interface DetectLanguageResponse {
  language: string;
  text: string;
}

const API_BASE = '/api/chatbot';

export const chatbotApi = {
  async chat(request: ChatRequest): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Erro na requisição: ${response.statusText}`);
    }

    return response.json();
  },

  async extractText(file: File): Promise<OcrResult> {
    const form = new FormData();
    form.append('file', file);

    const response = await fetch(`${API_BASE}/extract-text`, {
      method: 'POST',
      body: form
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Erro na requisição: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  },

  async extractStructured(request: ExtractStructuredRequest): Promise<any> {
    const response = await fetch(`${API_BASE}/extract-structured`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Erro na requisição: ${response.statusText}`);
    }

    const data = await response.json();
    return data.data;
  },

  async detectLanguage(request: DetectLanguageRequest): Promise<string> {
    const response = await fetch(`${API_BASE}/detect-language`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Erro na requisição: ${response.statusText}`);
    }

    const data = await response.json();
    return data.language;
  },

  async getProviderInfo(): Promise<ProviderInfo> {
    const response = await fetch(`${API_BASE}/provider-info`);

    if (!response.ok) {
      throw new Error(`Erro na requisição: ${response.statusText}`);
    }

    return response.json();
  }
};