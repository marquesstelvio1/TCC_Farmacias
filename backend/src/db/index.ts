import { Pool } from 'pg';
import { logger } from '../utils/logger';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  logger.error('Erro inesperado no pool do PostgreSQL', err);
});

pool.on('connect', () => {
  logger.debug('Nova ligação ao PostgreSQL estabelecida');
});

export { pool };