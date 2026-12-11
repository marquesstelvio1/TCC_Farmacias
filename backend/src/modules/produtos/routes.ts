import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.json({ message: 'Produtos' }));
export { router as produtosRoutes };
