import { Request, Response } from 'express';
import { OCRService } from './services/ocrService';
import { AIServiceFactory } from './services/aiService';
import { logger } from '../../utils/logger';

let ocrService: OCRService | null = null;
const getOcrService = () => (ocrService ??= new OCRService());

interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

export class ChatbotController {
  static async chat(req: Request, res: Response) {
    try {
      const { message, context, history } = req.body;

      if (!message) {
        return res.status(400).json({ error: 'Mensagem é obrigatória' });
      }

      const aiService = AIServiceFactory.getService('auto');

      let systemPrompt = `Você é um assistente virtual especializado em farmácias.
Responda de forma clara, profissional, útil e direta.
NÃO use saudações (Olá, Oi, Bom dia, etc.) no início das respostas. Vá direto ao ponto.
Use português brasileiro em todas as respostas.`;

      if (context) {
        systemPrompt += ` Contexto adicional: ${context}`;
      }

      let fullPrompt = message;

      if (history && Array.isArray(history)) {
        history.forEach((msg: { role: string; content: string }) => {
          fullPrompt += `\n${msg.role}: ${msg.content}`;
        });
        fullPrompt += `\nuser: ${message}`;
      }

      const response = await aiService.generateResponse(fullPrompt, systemPrompt);

      res.json({
        success: true,
        response,
        usage: {
          provider: process.env.OCR_ENGINE || 'auto'
        }
      });
    } catch (error: any) {
      logger.error('Erro no chat', error);
      res.status(500).json({
        error: 'Erro interno do servidor',
        details: error.message
      });
    }
  }

  static async extractText(req: Request, res: Response) {
    try {
      const files = req.files as { [fieldname: string]: MulterFile[] } | MulterFile[];
      if (!files) {
        return res.status(400).json({ error: 'Arquivo é obrigatório' });
      }

      const fileField = files as { [fieldname: string]: MulterFile[] };
      if (!fileField['file']) {
        return res.status(400).json({ error: 'Arquivo é obrigatório' });
      }

      const file = fileField['file'][0];

      const result = await getOcrService().extractText(file.buffer, {
        detectLanguage: true,
        extractConfidence: true
      });

      res.json({
        success: true,
        data: result
      });
    } catch (error: any) {
      logger.error('Erro na extração de texto', error);
      res.status(500).json({
        error: 'Erro ao extrair texto',
        details: error.message
      });
    }
  }

  static async extractStructured(req: Request, res: Response) {
    try {
      const { text, schema } = req.body;

      if (!text) {
        return res.status(400).json({ error: 'Texto é obrigatório' });
      }

      if (!schema) {
        return res.status(400).json({ error: 'Schema é obrigatório' });
      }

      const aiService = AIServiceFactory.getService('auto');

      const result = await aiService.extractStructuredData(text, schema);

      res.json({
        success: true,
        data: result
      });
    } catch (error: any) {
      logger.error('Erro na extração estruturada', error);
      res.status(500).json({
        error: 'Erro ao extrair dados estruturados',
        details: error.message
      });
    }
  }

  static async detectLanguage(req: Request, res: Response) {
    try {
      const { text } = req.body;

      if (!text) {
        return res.status(400).json({ error: 'Texto é obrigatório' });
      }

      const aiService = AIServiceFactory.getService('auto');
      const language = await aiService.detectLanguage(text);

      res.json({
        success: true,
        language,
        text: text.substring(0, 100) + (text.length > 100 ? '...' : '')
      });
    } catch (error: any) {
      logger.error('Erro na detecção de idioma', error);
      res.status(500).json({
        error: 'Erro ao detectar idioma',
        details: error.message
      });
    }
  }

  static async getProviderInfo(req: Request, res: Response) {
    try {
      const provider = process.env.OCR_ENGINE || 'auto';

      res.json({
        provider,
        googleApiKey: process.env.GOOGLE_API_KEY ? 'configurado' : 'não configurado',
        anthropicApiKey: process.env.ANTHROPIC_API_KEY ? 'configurado' : 'não configurado',
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
        allowedTypes: process.env.ALLOWED_FILE_TYPES || 'png,jpg,jpeg,pdf'
      });
    } catch (error: any) {
      res.status(500).json({
        error: 'Erro ao obter informações do provedor',
        details: error.message
      });
    }
  }
}