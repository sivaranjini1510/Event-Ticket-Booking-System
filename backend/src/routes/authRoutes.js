import { Router } from 'express';
import { loginUser, registerUser } from '../services/authService.js';
import { authenticate } from '../middleware/authenticate.js';
import User from '../models/User.js';
import HttpError from '../errors/HttpError.js';
import { rateLimit } from 'express-rate-limit';

const router = Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX || 10),
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.', details: null },
      message: 'Too many authentication attempts. Try again later.',
    });
  },
});

router.post('/register', authRateLimit, async (request, response) => {
  const result = await registerUser(request.body ?? {});
  response.status(201).json(result);
});

router.post('/login', authRateLimit, async (request, response) => {
  const result = await loginUser(request.body ?? {});
  response.status(200).json(result);
});

router.get('/me', authenticate, async (request, response) => {
  const user = await User.findById(request.auth.userId);
  if (!user) {
    throw new HttpError(404, 'User not found');
  }
  response.status(200).json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
});

export default router;
