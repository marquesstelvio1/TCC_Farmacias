import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.json({ message: 'Pagamentos' }));
export { router as pagamentosRoutes };
