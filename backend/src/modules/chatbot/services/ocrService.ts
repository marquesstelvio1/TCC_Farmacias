import { AIServiceFactory, OCRResult } from './aiService';
import fs from 'fs';
import path from 'path';

export interface OCRExtractionOptions {
  extractConfidence?: boolean;
  detectLanguage?: boolean;
  preprocess?: boolean;
}

export interface OCRExtractionResult extends OCRResult {
  text: string;
  confidence: number;
  language: string;
  metadata?: {
    fileSize: number;
    mimeType: string;
    dimensions?: { width: number; height: number };
  };
}

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];
type ImageMimeType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760');

function mimeTypeToImageType(mimeType: string): ImageMimeType {
  const map: Record<string, ImageMimeType> = {
    'image/png': 'image/png',
    'image/jpeg': 'image/jpeg',
    'image/jpg': 'image/jpeg',
    'image/gif': 'image/gif',
    'image/webp': 'image/webp'
  };
  return map[mimeType] || 'image/png';
}

export class OCRService {
  private aiService: ReturnType<typeof AIServiceFactory.getService>;

  constructor() {
    this.aiService = AIServiceFactory.getService('auto');
  }

  async extractText(
    fileInput: string | Buffer,
    options: OCRExtractionOptions = {}
  ): Promise<OCRExtractionResult> {
    let base64Image: string;
    let mimeType: string;

    if (Buffer.isBuffer(fileInput)) {
      base64Image = fileInput.toString('base64');
      mimeType = 'image/png';
    } else if (fileInput.startsWith('data:')) {
      const matches = fileInput.match(/^data:(image\/\w+|application\/pdf);base64,(.+)$/);
      if (!matches) {
        throw new Error('Formato de arquivo inválido');
      }
      mimeType = matches[1];
      base64Image = matches[2];
    } else {
      const ext = path.extname(fileInput).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.pdf': 'application/pdf'
      };
      mimeType = mimeMap[ext] || 'image/png';
      base64Image = fs.readFileSync(fileInput).toString('base64');
    }

    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new Error(`Tipo de arquivo não suportado: ${mimeType}`);
    }

    const fileSize = (base64Image.length * 3) / 4;
    if (fileSize > MAX_FILE_SIZE) {
      throw new Error(`Tamanho do arquivo excede o limite de ${MAX_FILE_SIZE} bytes`);
    }

    let result;

    if (mimeType === 'application/pdf') {
      result = await this.extractFromPdf(base64Image, options);
    } else {
      const imageMimeType = mimeTypeToImageType(mimeType);
      result = await this.aiService.extractTextFromImage(base64Image, imageMimeType);
    }

    if (options.detectLanguage) {
      const language = await this.aiService.detectLanguage(result.text);
      result.language = language;
    }

    return {
      ...result,
      metadata: {
        fileSize,
        mimeType
      }
    };
  }

  private async extractFromPdf(base64Pdf: string, options: OCRExtractionOptions): Promise<OCRResult> {
    const prompt = `Extraia todo o texto deste documento PDF. Preservar formatação onde possível, mas priorizar extração completa de texto.`;

    const result = await this.aiService.generateResponse(prompt);

    return {
      text: result,
      confidence: 0.9,
      language: 'unknown'
    };
  }
}