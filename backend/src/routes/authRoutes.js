import { Router } from 'express';
import { loginUser, registerUser } from '../services/authService.js';

const router = Router();

router.post('/register', async (request, response) => {
  const result = await registerUser(request.body ?? {});
  response.status(201).json(result);
});

router.post('/login', async (request, response) => {
  const result = await loginUser(request.body ?? {});
  response.status(200).json(result);
});

export default router;
