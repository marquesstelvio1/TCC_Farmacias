import { AIServiceFactory, AIProvider, OCRResult } from './aiService';

export class ProviderService {
  private services: Map<string, AIProvider>;

  constructor() {
    this.services = new Map();
    this.initializeServices();
  }

  private initializeServices() {
    if (process.env.GOOGLE_API_KEY) {
      try {
        this.services.set('gemini', AIServiceFactory.getService('gemini'));
      } catch (e) {
        console.warn('Falha ao inicializar serviço Gemini');
      }
    }

    if (process.env.ANTHROPIC_API_KEY) {
      try {
        this.services.set('anthropic', AIServiceFactory.getService('anthropic'));
      } catch (e) {
        console.warn('Falha ao inicializar serviço Anthropic');
      }
    }
  }

  getProviders(): string[] {
    return Array.from(this.services.keys());
  }

  getPrimaryProvider(): string | null {
    const preferred = process.env.OCR_ENGINE || 'auto';

    if (preferred === 'auto' && this.services.size > 0) {
      return this.services.has('gemini')
        ? 'gemini'
        : (this.services.keys().next().value ?? null);
    }

    return this.services.has(preferred) ? preferred : null;
  }

  async chat(prompt: string, options?: { systemPrompt?: string; provider?: string }): Promise<string> {
    const provider = options?.provider || this.getPrimaryProvider();

    if (!provider || !this.services.has(provider)) {
      throw new Error(`Provedor de IA não disponível: ${provider}`);
    }

    const service = this.services.get(provider)!;
    return service.generateResponse(prompt, options?.systemPrompt);
  }

  async extractText(imageBase64: string, mimeType: string): Promise<OCRResult> {
    const provider = this.getPrimaryProvider();

    if (!provider || !this.services.has(provider)) {
      throw new Error('Nenhum provedor de IA disponível para OCR');
    }

    const service = this.services.get(provider)!;
    return (service as any).extractTextFromImage(imageBase64, mimeType);
  }

  async detectLanguage(text: string): Promise<string> {
    const provider = this.getPrimaryProvider();

    if (!provider || !this.services.has(provider)) {
      throw new Error('Nenhum provedor de IA disponível');
    }

    const service = this.services.get(provider)!;
    return service.detectLanguage(text);
  }

  getStatus(): { available: boolean; providers: string[]; primary: string | null } {
    return {
      available: this.services.size > 0,
      providers: this.getProviders(),
      primary: this.getPrimaryProvider()
    };
  }
}

export const providerService = new ProviderService();