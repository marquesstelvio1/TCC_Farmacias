import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { routes } from './routes';
import { pool } from './db';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { globalLimiter } from './middleware/rateLimiter';
import { UPLOADS_DIR } from './middleware/upload';
import { initSocket } from './socket';
import { logger } from './utils/logger';

const app = express();
const port = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Confiar no proxy reverso (Nginx/Render/Railway/Cloudflare) para IP real e x-forwarded-proto
app.set('trust proxy', 1);

// Redirecionamento HTTPS em produção (ou quando FORCE_HTTPS=true)
if (isProd || process.env.FORCE_HTTPS === 'true') {
  app.use((req, res, next) => {
    const proto = req.headers['x-forwarded-proto'];
    if (!req.secure && proto && proto !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    next();
  });
}

// Headers de segurança (HSTS ativo em produção)
app.use(
  helmet({
    hsts: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  })
);

// CORS restrito às origens configuradas em ALLOWED_ORIGINS
const defaultDevOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
];
const allowedOrigins = (process.env.ALLOWED_ORIGINS || (isProd ? '' : defaultDevOrigins.join(',')))
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      logger.warn(`CORS bloqueado para origem não autorizada: ${origin}`);
      return callback(new Error('Origem não permitida por CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(requestLogger);
app.use('/api', globalLimiter);
// Logos/marcas carregadas — servidas em /api/uploads/... (frontend usa o proxy /api)
app.use('/api/uploads', express.static(UPLOADS_DIR, { index: false, dotfiles: 'deny' }));
app.use('/api', routes);
app.use(errorHandler);

// Health check do banco de dados
app.get('/api/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1 as test');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    logger.error('Health check DB falhou', error);
    res.status(500).json({ status: 'error', database: 'disconnected', error: error.message });
  }
});

// Export pool for use in other modules
export { pool };

const server = app.listen(port, () => {
  logger.info(`Servidor rodando em http://localhost:${port} (LOG_LEVEL=${process.env.LOG_LEVEL || 'auto'})`);
});

// WebSocket (Socket.IO) — handshake autenticado com JWT e salas protegidas
initSocket(server);
