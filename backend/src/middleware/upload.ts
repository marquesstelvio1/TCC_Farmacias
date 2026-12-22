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
