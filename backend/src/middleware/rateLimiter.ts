import type { RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;

/** Limite global para todas as rotas /api */
export const globalLimiter = rateLimit({
  windowMs,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados pedidos. Tente novamente dentro de alguns minutos.' },
}) as unknown as RequestHandler;

/** Limite restrito para autenticação (/api/auth) — mitiga brute force */
export const authLimiter = rateLimit({
  windowMs,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas tentativas de autenticação. Aguarde alguns minutos.' },
}) as unknown as RequestHandler;

/** Limite para rotas administrativas (/api/admin) */
export const adminLimiter = rateLimit({
  windowMs,
  max: Number(process.env.ADMIN_RATE_LIMIT_MAX) || 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Limite de pedidos administrativos excedido. Tente novamente em breve.' },
}) as unknown as RequestHandler;

/** Limite para pagamentos (/api/pagamentos) */
export const pagamentosLimiter = rateLimit({
  windowMs,
  max: Number(process.env.PAGAMENTOS_RATE_LIMIT_MAX) || 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados pedidos de pagamento. Aguarde alguns minutos.' },
}) as unknown as RequestHandler;
