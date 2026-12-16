import { Router } from 'express';
import { ChatbotController } from './chatbotController';
import { upload } from '../../middleware/upload';

const router = Router();

router.post('/chat', ChatbotController.chat);
router.post('/extract-text', (upload as any).single('file'), (req: any, res: any) => ChatbotController.extractText(req, res));
router.post('/extract-structured', ChatbotController.extractStructured);
router.post('/detect-language', ChatbotController.detectLanguage);
router.get('/provider-info', ChatbotController.getProviderInfo);

export const chatbotRoutes = router;
export default chatbotRoutes;