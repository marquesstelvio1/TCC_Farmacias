import { Router } from 'express';
import { healthCheck, detailedHealthCheck } from './healthController';

const router = Router();

router.get('/', healthCheck);
router.get('/detailed', detailedHealthCheck);

export { router as healthRoutes };
