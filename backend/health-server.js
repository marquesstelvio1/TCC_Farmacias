const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

// Middleware para parsing de JSON
app.use(express.json());

// Health check básico
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend',
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime()
  });
});

// Health check detalhado
app.get('/health/detailed', async (req, res) => {
  const healthStatus = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend',
    version: '1.0.0',
    checks: {
      server: 'up',
      database: 'pending',
      redis: 'pending'
    },
    memory: process.memoryUsage(),
    uptime: process.uptime()
  };

  res.status(200).json(healthStatus);
});

// Health check de database
app.get('/health/database', async (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    check: 'database',
    result: 'connection_pending'
  });
});

// Status da aplicação
app.get('/status', (req, res) => {
  res.json({
    name: 'farmacias-backend',
    version: '1.0.0',
    status: 'running',
    endpoints: [
      '/health',
      '/health/detailed',
      '/health/database',
      '/status'
    ]
  });
});

// Rotas principais placeholder
app.get('/api', (req, res) => {
  res.json({ message: 'API Farmácias - TCC', version: '1.0.0' });
});

// Iniciar servidor
app.listen(port, () => {
  console.log(`Health server running on port ${port}`);
});