import { Request, Response } from 'express';

export const healthCheck = (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend',
    version: process.env.npm_package_version || '1.0.0'
  });
};

export const detailedHealthCheck = async (req: Request, res: Response) => {
  const healthStatus = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend',
    version: process.env.npm_package_version || '1.0.0',
    checks: {
      database: 'pending',
      server: 'up'
    }
  };

  try {
    // Verificar conexão com database
    const dbStatus = await checkDatabase();
    healthStatus.checks.database = dbStatus;
  } catch (error) {
    healthStatus.checks.database = 'error';
    healthStatus.status = 'degraded';
  }

  const statusCode = healthStatus.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(healthStatus);
};

async function checkDatabase(): Promise<string> {
  // Placeholder - implementar conexão real
  return 'ok';
}
