import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

const storage = multer.memoryStorage();

const fileFilter = (req: any, file: any, cb: any) => {
  const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'png,jpg,jpeg,pdf')
    .split(',')
    .map(t => t.trim().toLowerCase());

  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');

  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Tipo de arquivo não suportado. Tipos permitidos: ${allowedTypes.join(', ')}`), false);
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760')
  },
  fileFilter
});

/** Diretório base dos uploads — servido estaticamente em /api/uploads (server.ts). */
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

/** Upload de logos de marcas: só imagens, máx. 5 MB (AGENTS.md — regra 9). */
export const logoUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req: any, file: any, cb: any) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const allowed = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`Tipo não suportado para logo. Use: ${allowed.join(', ')}`), false);
  },
});

/** wrapper do multer.single(field) → erros de upload respondem 400 (não 500). */
export function imagemUploadSingle(field: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    logoUpload.single(field)(req as any, res as any, (err: any) => {
      if (err) {
        logger.warn(`Upload de imagem rejeitado em ${req.method} ${req.originalUrl} — ${err.message}`);
        return res.status(400).json({ error: err.message || 'Erro no upload do arquivo' });
      }
      next();
    });
  };
}

/** wrapper do multer.single('logo') → erros de upload respondem 400 (não 500). */
export const logoUploadSingle = imagemUploadSingle('logo');

/** Garante que o diretório existe e devolve o caminho completo da pasta. */
export function ensureUploadDir(subdir: string): string {
  const dir = path.join(UPLOADS_DIR, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Upload de documentos de estafeta (BI/Passaporte e Livrete): imagens ou PDF, máx. 5 MB. */
export const estafetaDocUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req: any, file: any, cb: any) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const allowed = ['png', 'jpg', 'jpeg', 'webp', 'pdf'];
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`Formato não suportado (${file.fieldname}). Use PNG, JPG, WEBP ou PDF.`), false);
  },
});

export function estafetaDocsFields(req: Request, res: Response, next: NextFunction) {
  estafetaDocUpload.fields([
    { name: 'bi_passaporte', maxCount: 1 },
    { name: 'livrete', maxCount: 1 },
  ])(req as any, res as any, (err: any) => {
    if (err) {
      logger.warn(`Upload de documentos de estafeta rejeitado — ${err.message}`);
      return res.status(400).json({ error: err.message || 'Erro no upload dos documentos' });
    }
    next();
  });
}

/** Valida magic bytes de imagem (PNG/JPG/WEBP) ou PDF e devolve a extensão segura. */
export function detectarExtensaoDocumento(buffer: Buffer): string | null {
  if (!buffer || buffer.length < 4) return null;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return '.png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  // PDF: %PDF
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    return '.pdf';
  }
  return null;
}
