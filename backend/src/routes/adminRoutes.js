import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/authenticate.js';
import { getAdminDashboardStats } from '../services/adminService.js';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/stats', async (_request, response) => {
  response.status(200).json(await getAdminDashboardStats());
});

export default router;
