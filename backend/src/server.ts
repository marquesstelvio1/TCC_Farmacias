import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { routes } from './routes';
import { pool } from './db';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/api', routes);

// Health check do banco de dados
app.get('/api/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1 as test');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    res.status(500).json({ status: 'error', database: 'disconnected', error: error.message });
  }
});

// Export pool for use in other modules
export { pool };

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});
