import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/authenticate.js';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../services/eventService.js';
import { bookEvent } from '../services/bookingService.js';

const router = Router();

router.use(authenticate);

router.get('/search', async (request, response) => {
  const events = await searchUpcomingEvents(request.query);
  response.status(200).json(events);
});

router.get('/', async (_request, response) => {
  const events = await listUpcomingEvents();
  response.status(200).json(events);
});

router.post('/:id/book', async (request, response) => {
  const booking = await bookEvent(request.auth.userId, request.params.id, request.body?.tickets);
  response.status(201).json(booking);
});

router.post('/', requireAdmin, async (request, response) => {
  const event = await createEvent(request.body ?? {});
  response.status(201).json(event);
});

router.put('/:id', requireAdmin, async (request, response) => {
  const event = await updateEvent(request.params.id, request.body ?? {});
  response.status(200).json(event);
});

router.delete('/:id', requireAdmin, async (request, response) => {
  await deleteEvent(request.params.id);
  response.status(204).end();
});

router.post('/:id/add-seats', requireAdmin, async (request, response) => {
  const event = await addEventSeats(request.params.id, request.body ?? {});
  response.status(200).json(event);
});

export default router;
