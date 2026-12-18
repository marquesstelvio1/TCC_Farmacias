import { Router } from 'express';
import { authRoutes } from './modules/auth/routes';
import { produtosRoutes } from './modules/produtos/routes';
import { encomendasRoutes } from './modules/encomendas/routes';
import { pagamentosRoutes } from './modules/pagamentos/routes';
import { entregasRoutes } from './modules/entregas/routes';
import { farmaciasRoutes } from './modules/farmacias/routes';
import { adminRoutes } from './modules/admin/routes';
import { healthRoutes } from './health/routes';
import { chatbotRoutes } from './modules/chatbot/routes';
import { authLimiter, adminLimiter, pagamentosLimiter } from './middleware/rateLimiter';

export const routes = Router();

routes.use('/health', healthRoutes);
routes.use('/auth', authLimiter, authRoutes);
routes.use('/produtos', produtosRoutes);
routes.use('/encomendas', encomendasRoutes);
routes.use('/pagamentos', pagamentosLimiter, pagamentosRoutes);
routes.use('/entregas', entregasRoutes);
routes.use('/farmacias', farmaciasRoutes);
routes.use('/admin', adminLimiter, adminRoutes);
routes.use('/chatbot', chatbotRoutes);
