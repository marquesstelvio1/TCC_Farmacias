import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { logger } from '../utils/logger';

/**
 * Middleware de validação com zod (AGENTS.md — regra 4).
 * Valida `req.body` (default), `req.params` ou `req.query` via source.
 * Em caso de falha responde 400 com { error } em português e regista warn.
 * Nota: `req.query` do Express é getter (só validação, sem reatribuição — o
 * controller faz o parse final para aplicar defaults).
 */
export function validate(schema: ZodSchema, source: 'body' | 'params' | 'query' = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    const input = source === 'body' ? (req.body ?? {}) : source === 'params' ? req.params : req.query;
    const result = schema.safeParse(input);

    if (!result.success) {
      const msg = result.error.issues
        .map((issue) => `${issue.path.join('.') || source}: ${issue.message}`)
        .join('; ');
      logger.warn(`Validação falhou em ${req.method} ${req.originalUrl} — ${msg}`);
      return res.status(400).json({ error: msg });
    }

    if (source === 'body') {
      req.body = result.data;
    } else if (source === 'params') {
      Object.assign(req.params, result.data);
    }
    next();
  };
}
