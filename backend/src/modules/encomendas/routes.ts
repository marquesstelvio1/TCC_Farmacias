import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.json({ message: 'Encomendas' }));
export { router as encomendasRoutes };
