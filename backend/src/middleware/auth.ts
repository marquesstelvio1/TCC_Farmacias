import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    tipo: string;
  };
}

export const auth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.debug(`auth: token em falta (${req.method} ${req.originalUrl})`);
    return res.status(401).json({ error: 'Token de autenticação não fornecido' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      logger.error('JWT_SECRET não definido no ambiente');
      return res.status(500).json({ error: 'Erro de configuração do servidor' });
    }

    const decoded = jwt.verify(token, jwtSecret) as {
      id: number;
      email: string;
      tipo: string;
    };

    req.user = decoded;
    next();
  } catch {
    logger.warn(`auth: token inválido/expirado (${req.method} ${req.originalUrl})`);
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
};

export const authorize = (...allowedTypes: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autenticado' });
    }

    if (!allowedTypes.includes(req.user.tipo)) {
      logger.warn(`authorize: acesso negado (user=${req.user.id}, tipo=${req.user.tipo}, permitidos=${allowedTypes.join(',')})`);
      return res.status(403).json({ error: 'Acesso não autorizado' });
    }

    next();
  };
};
