import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { cancelBooking, listUserBookings } from '../services/bookingService.js';

const router = Router();

router.use(authenticate);

router.get('/me', async (request, response) => {
  const bookings = await listUserBookings(request.auth.userId);
  response.status(200).json(bookings);
});

router.post('/:id/cancel', async (request, response) => {
  const booking = await cancelBooking(request.auth.userId, request.params.id);
  response.status(200).json(booking);
});

export default router;
