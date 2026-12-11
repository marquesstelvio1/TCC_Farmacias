const express = require('express');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoints
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend',
    version: '1.0.0',
    uptime: process.uptime()
  });
});

app.get('/health/detailed', (req, res) => {
  res.status(200).json({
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
  });
});

app.get('/health/database', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    check: 'database',
    result: 'connection_pending'
  });
});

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

// Root
app.get('/', (req, res) => {
  res.json({
    message: 'API Farmácias - TCC',
    version: '1.0.0',
    status: 'active',
    endpoints: [
      '/health',
      '/health/detailed',
      '/health/database',
      '/status',
      '/api'
    ]
  });
});

// API placeholder
app.get('/api', (req, res) => {
  res.json({ message: 'API endpoints - Coming soon' });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});