import mongoose from 'mongoose';
import HttpError from '../errors/HttpError.js';
import Event from '../models/Event.js';
import Movie, { movieCertifications, movieFormats, movieGenres, movieStatuses } from '../models/Movie.js';

function cleanText(value, field, max = 2000) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new HttpError(400, `${field} is required and must be at most ${max} characters`);
  }
  return value.trim();
}

function validUrl(value, field, required = false) {
  if (!value && !required) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('unsupported protocol');
    return url.toString();
  } catch {
    throw new HttpError(400, `${field} must be a valid HTTP or HTTPS URL`);
  }
}

function normalizeMovie(input = {}) {
  const releaseDate = new Date(input.releaseDate);
  if (!input.releaseDate || Number.isNaN(releaseDate.getTime())) throw new HttpError(400, 'Release date is required');
  const cast = Array.isArray(input.cast) ? input.cast : typeof input.cast === 'string' ? input.cast.split(',') : [];
  const normalizedCast = cast.map((name) => typeof name === 'string' ? name.trim() : '').filter(Boolean);
  const durationMinutes = Number(input.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1000) {
    throw new HttpError(400, 'Duration must be a positive whole number of minutes');
  }
  if (!movieGenres.includes(input.genre)) throw new HttpError(400, 'Select a supported movie category');
  if (!movieFormats.includes(input.format)) throw new HttpError(400, 'Select a supported movie format');
  if (!movieCertifications.includes(input.certification)) throw new HttpError(400, 'Select a supported certification');
  if (!movieStatuses.includes(input.status)) throw new HttpError(400, 'Select a supported movie status');
  if (normalizedCast.length === 0 || normalizedCast.length > 50) throw new HttpError(400, 'Add between 1 and 50 cast members');
  return {
    movieId: cleanText(input.movieId, 'Movie ID', 40).toUpperCase(),
    movieName: cleanText(input.movieName, 'Movie name', 120),
    genre: input.genre,
    story: cleanText(input.story, 'Movie story'),
    posterUrl: validUrl(input.posterUrl, 'Poster URL', true),
    releaseDate,
    language: cleanText(input.language, 'Language', 80),
    format: input.format,
    certification: input.certification,
    durationMinutes,
    directorName: cleanText(input.directorName, 'Director name', 120),
    cast: normalizedCast,
    trailerUrl: validUrl(input.trailerUrl, 'Trailer URL'),
    status: input.status,
  };
}

function mapMovieError(error) {
  if (error?.code === 11000) throw new HttpError(409, 'A movie with this ID already exists');
  if (error?.name === 'ValidationError' || error?.name === 'CastError') throw new HttpError(400, 'Movie details are invalid');
  throw error;
}

async function removeLegacyMovieTextIndex() {
  try {
    const indexes = await Movie.collection.indexes();
    const legacyTextIndex = indexes.find((index) => index.weights?.movieName && index.weights?.story);
    if (legacyTextIndex) await Movie.collection.dropIndex(legacyTextIndex.name);
  } catch (error) {
    // A new database has no movies collection or index to migrate yet.
    if (error.code !== 26 && error.codeName !== 'NamespaceNotFound') throw error;
  }
}

export async function listMovies(adminId) {
  if (!mongoose.isValidObjectId(adminId)) throw new HttpError(400, 'Admin ID is invalid');
  return Movie.find({ createdBy: adminId }).sort({ movieName: 1 });
}

export async function createMovie(input, adminId) {
  if (!mongoose.isValidObjectId(adminId)) throw new HttpError(400, 'Admin ID is invalid');
  try {
    await removeLegacyMovieTextIndex();
    return await Movie.create({ ...normalizeMovie(input), createdBy: adminId });
  } catch (error) {
    mapMovieError(error);
  }
}

export async function listAdminMovieShows(adminId) {
  return Event.find({ createdBy: adminId, category: 'MOVIES', movieId: { $ne: null } })
    .populate('movieId', 'movieId movieName genre status')
    .sort({ startDateTime: 1 });
}

export async function listPublicMovieShows(city) {
  const filter = { category: 'MOVIES', movieId: { $ne: null }, startDateTime: { $gt: new Date() }, seatsAvailable: { $gt: 0 } };
  if (typeof city === 'string' && city.trim()) filter.city = new RegExp(`^${city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const shows = await Event.find(filter).populate('movieId', 'movieId movieName genre story posterUrl releaseDate language format certification durationMinutes directorName cast trailerUrl status').sort({ city: 1, startDateTime: 1 });
  return shows.filter((show) => show.movieId?.status !== 'Completed');
}

export async function createMovieShow(movieId, input = {}, adminId) {
  if (!mongoose.isValidObjectId(movieId) || !mongoose.isValidObjectId(adminId)) {
    throw new HttpError(400, 'Movie or admin ID is invalid');
  }
  const movie = await Movie.findOne({ _id: movieId, createdBy: adminId });
  if (!movie) throw new HttpError(404, 'Movie not found');
  if (movie.status === 'Completed') throw new HttpError(400, 'Completed movies cannot have new shows');

  const startDateTime = new Date(input.showDateTime);
  if (!input.showDateTime || Number.isNaN(startDateTime.getTime()) || startDateTime <= new Date()) {
    throw new HttpError(400, 'Show date and time must be in the future');
  }
  const ticketPrice = Number(input.ticketPrice);
  const totalSeats = Number(input.totalSeats);
  const seatsAvailable = Number(input.availableSeats);
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0) throw new HttpError(400, 'Ticket price must be zero or more');
  if (!Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 1000) throw new HttpError(400, 'Total seats must be a whole number from 1 to 1000');
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0 || seatsAvailable > totalSeats) {
    throw new HttpError(400, 'Available seats must be between zero and total seats');
  }
  const city = cleanText(input.city, 'City', 100);
  const theatreName = cleanText(input.theatreName, 'Theatre name', 120);
  const screen = cleanText(input.screen, 'Screen', 80);
  const details = {
    movieId: movie._id.toString(),
    genre: movie.genre,
    language: movie.language,
    format: movie.format,
    certification: movie.certification,
    durationMinutes: movie.durationMinutes,
    directorName: movie.directorName,
    cast: movie.cast,
    trailerUrl: movie.trailerUrl,
    movieStatus: movie.status,
    seatMap: Array.from({ length: totalSeats }, (_, index) => ({
      seatNumber: `S${index + 1}`,
      seatType: index >= Math.floor(totalSeats * 0.85) ? 'RECLINER' : index >= Math.floor(totalSeats * 0.6) ? 'PREMIUM' : 'REGULAR',
    })),
  };
  try {
    return await Event.create({
      eventCode: `SHOW-${movie.movieId}-${new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase()}`,
      name: movie.movieName,
      description: movie.story,
      imageUrl: movie.posterUrl,
      venue: theatreName,
      city,
      category: 'MOVIES',
      categoryDetails: details,
      date: startDateTime,
      startDateTime,
      ticketPrice,
      totalSeats,
      seatsAvailable,
      movieId: movie._id,
      screen,
      createdBy: adminId,
    });
  } catch (error) {
    mapMovieError(error);
  }
}
