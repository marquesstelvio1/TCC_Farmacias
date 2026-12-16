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

export const adminAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  // Verifica se o token foi fornecido
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.debug(`adminAuth: token em falta (${req.method} ${req.originalUrl})`);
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

    // Superadmin (credenciais fixas do .env) ou admin normal podem aceder
    const isSuperadmin = decoded.tipo === 'superadmin' && decoded.email === process.env.SUPERADMIN_EMAIL;

    if (decoded.tipo !== 'admin' && !isSuperadmin) {
      logger.warn(`adminAuth: acesso negado a não-admin (user=${decoded.id}, tipo=${decoded.tipo})`);
      return res.status(403).json({ error: 'Acesso restrito a administradores' });
    }

    req.user = decoded;
    next();
  } catch {
    logger.warn(`adminAuth: token inválido/expirado (${req.method} ${req.originalUrl})`);
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
};

// Função para criar o primeiro usuário admin
export const initAdmin = async () => {
  const { pool } = await import('../db');
  const email = process.env.SUPERADMIN_EMAIL || 'admin@cuida.app';
  const password = process.env.SUPERADMIN_PASSWORD;

  if (!password) {
    logger.warn('initAdmin: SUPERADMIN_PASSWORD não definido, a saltar criação do admin');
    return;
  }

  const existingAdmin = await pool.query(
    'SELECT COUNT(*) FROM usuarios WHERE tipo = \'admin\''
  );

  if (existingAdmin.rows[0].count > 0) {
    return;
  }

  const bcrypt = await import('bcrypt');
  const senhaHash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `INSERT INTO usuarios (nome, email, senha, tipo, ativo)
     VALUES ('Super Admin', $1, $2, 'admin', true)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, nome, email, tipo, ativo, criado_em`,
    [email, senhaHash]
  );

  if (result.rows[0]) {
    logger.info(`Primeiro admin criado: id=${result.rows[0].id}, email=${result.rows[0].email}`);
  }
};