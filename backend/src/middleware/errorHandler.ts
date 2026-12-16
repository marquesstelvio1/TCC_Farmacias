import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || err.statusCode || 500;
  logger.error(`${req.method} ${req.originalUrl} -> ${status}: ${err.message}`, err.stack);

  if (res.headersSent) return next(err);

  res.status(status).json({
    error: status >= 500 ? 'Erro interno do servidor' : err.message,
  });
};
