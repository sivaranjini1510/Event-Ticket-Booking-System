import { Router } from 'express';
import { authenticate, requireAdmin, requireUser } from '../middleware/authenticate.js';
import {
  createEvent,
  addEventSeats,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  listAdminUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../services/eventService.js';
import { bookEvent } from '../services/bookingService.js';
import { categoryGroups } from '../events/categories.js';

const router = Router();

router.use(authenticate);

router.get('/categories', (_request, response) => {
  response.status(200).json(categoryGroups);
});

router.get('/search', async (request, response) => {
  const events = await searchUpcomingEvents(request.query);
  response.status(200).json(events);
});

router.get('/mine', requireAdmin, async (request, response) => {
  const events = await listAdminUpcomingEvents(request.auth.userId);
  response.status(200).json(events);
});

router.get('/', async (request, response) => {
  const events = await listUpcomingEvents(request.query);
  response.status(200).json(events);
});

router.get('/:id', async (request, response) => {
  const event = await getEventById(request.params.id);
  response.status(200).json(event);
});

router.post('/:id/book', requireUser, async (request, response) => {
  const booking = await bookEvent(request.auth.userId, request.params.id, request.body ?? {});
  response.status(201).json(booking);
});

router.post('/', requireAdmin, async (request, response) => {
  const event = await createEvent(request.body ?? {}, request.auth.userId);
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
