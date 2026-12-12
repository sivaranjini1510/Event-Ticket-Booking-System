import mongoose from 'mongoose';
import { loadEnvironment } from '../loadEnvironment.js';
import { connectDatabase } from '../database.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import { createSeedEvents } from './seedEventsData.js';

loadEnvironment();

try {
  await connectDatabase();
  const admin = await User.findOne({ email: process.env.ADMIN_EMAIL?.trim().toLowerCase(), role: 'ADMIN' });
  if (!admin) throw new Error('Run npm run seed:admin before seeding events');
  const events = createSeedEvents();
  for (const event of events) {
    await Event.updateOne(
      { eventCode: event.eventCode },
      { $set: { ...event, createdBy: admin._id } },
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
