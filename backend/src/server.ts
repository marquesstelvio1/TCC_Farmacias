import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { routes } from './routes';
import { pool } from './db';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { UPLOADS_DIR } from './middleware/upload';
import { logger } from './utils/logger';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(requestLogger);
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

app.listen(port, () => {
  logger.info(`Servidor rodando em http://localhost:${port} (LOG_LEVEL=${process.env.LOG_LEVEL || 'auto'})`);
});
