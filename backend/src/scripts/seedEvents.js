import mongoose from 'mongoose';
import { loadEnvironment } from '../loadEnvironment.js';
import { connectDatabase } from '../database.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import Movie from '../models/Movie.js';
import { createSeedEvents } from './seedEventsData.js';

loadEnvironment();

try {
  await connectDatabase();
  const admin = await User.findOne({ email: process.env.ADMIN_EMAIL?.trim().toLowerCase(), role: 'ADMIN' });
  if (!admin) throw new Error('Run npm run seed:admin before seeding events');
  const events = createSeedEvents();
  for (const event of events) {
    let eventToSeed = event;
    if (event.category === 'MOVIES') {
      const movieId = event.eventCode;
      const posterUrl = event.imageUrl || 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1000&q=80';
      const genre = event.categoryDetails.genre ?? 'Drama';
      const movie = await Movie.findOneAndUpdate(
        { movieId },
        { $set: {
          movieId,
          movieName: event.name,
          genre,
          story: event.description,
          posterUrl,
          releaseDate: event.startDateTime,
          language: event.categoryDetails.language ?? 'English',
          format: event.categoryDetails.format ?? '2D',
          certification: event.categoryDetails.certification ?? 'U/A',
          durationMinutes: event.categoryDetails.durationMinutes ?? 120,
          directorName: 'Gatherly Featured Director',
          cast: ['Featured Cast'],
          trailerUrl: '',
          status: 'Upcoming',
          createdBy: admin._id,
        } },
        { upsert: true, returnDocument: 'after', runValidators: true },
      );
      const totalSeats = event.totalSeats;
      eventToSeed = {
        ...event,
        imageUrl: posterUrl,
        movieId: movie._id,
        screen: '1',
        categoryDetails: {
          ...event.categoryDetails,
          movieId: movie._id.toString(),
          genre,
          directorName: movie.directorName,
          cast: movie.cast,
          trailerUrl: movie.trailerUrl,
          movieStatus: movie.status,
          seatMap: Array.from({ length: totalSeats }, (_, index) => ({
            seatNumber: `S${index + 1}`,
            seatType: index >= Math.floor(totalSeats * 0.85) ? 'RECLINER' : index >= Math.floor(totalSeats * 0.6) ? 'PREMIUM' : 'REGULAR',
          })),
        },
      };
    }
    await Event.updateOne(
      { eventCode: event.eventCode },
      { $set: { ...eventToSeed, createdBy: admin._id } },
      { upsert: true, runValidators: true },
    );
  }
  console.log(`Seeded ${events.length} Indian events across all categories`);
} catch (error) {
  console.error(`Unable to seed events: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
