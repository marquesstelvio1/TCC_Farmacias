import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.json({ message: 'Entregas' }));
export { router as entregasRoutes };
