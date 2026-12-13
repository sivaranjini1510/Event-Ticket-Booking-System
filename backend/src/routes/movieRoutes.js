import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/authenticate.js';
import { createMovie, createMovieShow, listAdminMovieShows, listMovies, listPublicMovieShows } from '../services/movieService.js';

const router = Router();
router.use(authenticate);

router.get('/shows/mine', requireAdmin, async (request, response) => {
  response.status(200).json(await listAdminMovieShows(request.auth.userId));
});

router.get('/shows', async (request, response) => {
  response.status(200).json(await listPublicMovieShows(request.query.city));
});

router.get('/', requireAdmin, async (request, response) => {
  response.status(200).json(await listMovies(request.auth.userId));
});

router.post('/', requireAdmin, async (request, response) => {
  response.status(201).json(await createMovie(request.body ?? {}, request.auth.userId));
});

router.post('/:movieId/shows', requireAdmin, async (request, response) => {
  response.status(201).json(await createMovieShow(request.params.movieId, request.body ?? {}, request.auth.userId));
});

export default router;
