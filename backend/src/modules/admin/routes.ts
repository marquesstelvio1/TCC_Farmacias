import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.json({ message: 'Admin' }));
export { router as adminRoutes };
