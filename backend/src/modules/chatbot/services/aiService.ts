import { GoogleGenerativeAI, Content, Part } from '@google/generative-ai';
import Anthropic from '@anthropic-ai/sdk';

export interface AIProvider {
  generateResponse(prompt: string, systemPrompt?: string): Promise<string>;
  extractStructuredData(text: string, schema: any): Promise<any>;
  detectLanguage(text: string): Promise<string>;
  extractTextFromImage(imageBase64: string, mimeType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'): Promise<OCRResult>;
}

export interface OCRResult {
  text: string;
  confidence: number;
  language: string;
}

const GEMINI_API_KEY = process.env.GOOGLE_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

/** Retry para erros transitórios (429/503/demanda alta) — o Gemini responde 503 com frequência. */
async function withRetry<T>(fn: () => Promise<T>, tentativas = 3): Promise<T> {
  let lastErr: any;
  for (let i = 0; i < tentativas; i++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const transient = /503|429|overloaded|ECONNRESET|ETIMEDOUT|timeout/i.test(String(err?.message || ''));
      if (!transient || i === tentativas - 1) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr;
}

class GeminiService implements AIProvider {
  private genAI: GoogleGenerativeAI;
  private model: any;
  private visionModel: any;

  constructor() {
    if (!GEMINI_API_KEY) {
      throw new Error('GOOGLE_API_KEY não configurado');
    }
    // Modelos antigos (gemini-pro) descontinuados; 3.8-flash instável (503). Override via env GEMINI_MODEL
    const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    this.genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: modelName });
    this.visionModel = this.genAI.getGenerativeModel({ model: modelName });
  }

  async generateResponse(prompt: string, systemPrompt?: string): Promise<string> {
    const contents: Content[] = [
      { role: 'user', parts: [{ text: prompt }] }
    ];

    return withRetry(async () => {
      const result = await this.model.generateContent({
        contents,
        systemInstruction: systemPrompt
      });
      return result.response.text();
    });
  }

  async extractStructuredData(text: string, schema: any): Promise<any> {
    const prompt = `Extraia os dados estruturados do texto fornecido conforme o schema. Retorne apenas JSON válido.

Schema: ${JSON.stringify(schema)}

Texto: ${text}`;

    const result = await this.generateResponse(prompt);

    try {
      return JSON.parse(result);
    } catch {
      throw new Error('Falha ao fazer parse da resposta JSON');
    }
  }

  async detectLanguage(text: string): Promise<string> {
    const prompt = `Detecte o idioma do texto fornecido. Retorne apenas o código do idioma (ex: pt, en, es, fr, de, it).

Texto: ${text}`;

    const result = await this.generateResponse(prompt);
    return result.trim().toLowerCase();
  }

  async extractTextFromImage(imageBase64: string, mimeType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'): Promise<OCRResult> {
    const result = await this.visionModel.generateContent({
      contents: [
        { role: 'user', parts: [{ text: 'Extraia todo o texto desta imagem. Retorne apenas o texto extraído.' }] },
        { role: 'user', parts: [{ inlineData: { data: imageBase64, mimeType } }] }
      ]
    });

    return {
      text: result.response.text(),
      confidence: 0.95,
      language: 'unknown'
    };
  }
}

class AnthropicService implements AIProvider {
  private client: Anthropic;

  constructor() {
    if (!ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY não configurado');
    }
    this.client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  }

  async generateResponse(prompt: string, systemPrompt?: string): Promise<string> {
    return withRetry(async () => {
      const message = await this.client.messages.create({
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 4000,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }]
      });

      const content = message.content[0];
      return content.type === 'text' ? content.text : '';
    });
  }

  async extractStructuredData(text: string, schema: any): Promise<any> {
    const prompt = `Extraia os dados estruturados do texto fornecido conforme o schema. Retorne apenas JSON válido.

Schema: ${JSON.stringify(schema)}

Texto: ${text}`;

    const result = await this.generateResponse(prompt);

    try {
      return JSON.parse(result);
    } catch {
      throw new Error('Falha ao fazer parse da resposta JSON');
    }
  }

  async detectLanguage(text: string): Promise<string> {
    const prompt = `Detecte o idioma do texto fornecido. Retorne apenas o código do idioma (ex: pt, en, es, fr, de, it).

Texto: ${text}`;

    const result = await this.generateResponse(prompt);
    return result.trim().toLowerCase();
  }

  async extractTextFromImage(imageBase64: string, mimeType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'): Promise<OCRResult> {
    const message = await this.client.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 4000,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Extraia todo o texto desta imagem. Retorne apenas o texto extraído.' },
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mimeType,
                data: imageBase64.replace(/^data:image\/\w+;base64,/, '')
              }
            }
          ]
        }
      ]
    });

    const content = message.content[0];
    const response = content.type === 'text' ? content.text : '';
    return {
      text: response,
      confidence: 0.95,
      language: 'unknown'
    };
  }
}

export class AIServiceFactory {
  static getService(provider: 'gemini' | 'anthropic' | 'auto' = 'auto'): AIProvider {
    const preferred = process.env.OCR_ENGINE || provider;

    if (preferred === 'gemini' || preferred === 'auto') {
      try {
        return new GeminiService();
      } catch {
        if (preferred === 'auto' && ANTHROPIC_API_KEY) {
          return new AnthropicService();
        }
        throw new Error('Nenhum provedor de IA configurado corretamente');
      }
    }

    if (preferred === 'anthropic') {
      try {
        return new AnthropicService();
      } catch {
        if (process.env.GOOGLE_API_KEY) {
          return new GeminiService();
        }
        throw new Error('Nenhum provedor de IA configurado corretamente');
      }
    }

    throw new Error(`Provedor de IA desconhecido: ${preferred}`);
  }
}