import bcrypt from 'bcryptjs';
import HttpError from '../errors/HttpError.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import { bcryptPasswordInput } from '../security/bcryptPassword.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const gmailPattern = /^[A-Z0-9._%+-]+@gmail\.com$/i;

export async function seedAdminAccount(email, password) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!gmailPattern.test(normalizedEmail)) {
    throw new HttpError(400, 'ADMIN_EMAIL must be a valid @gmail.com address');
  }
  if (
    typeof password !== 'string'
    || password.length < 8
    || password.length > 64
    || /\s/.test(password)
    || !/[A-Z]/.test(password)
    || !/[a-z]/.test(password)
    || !/[0-9]/.test(password)
    || !/[^A-Za-z0-9\s]/.test(password)
  ) {
    throw new HttpError(400, 'ADMIN_PASSWORD does not meet the password requirements');
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  const passwordHash = await bcrypt.hash(bcryptPasswordInput(password), 12);
  const admin = await User.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: { role: 'ADMIN', passwordHash, passwordScheme: 'bcrypt-sha256-v1' },
      $setOnInsert: { name: user?.name ?? 'Event Administrator' },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
  return admin;
}

export async function getAdminDashboardStats(now = new Date()) {
  const [totalEvents, upcomingEvents, sales] = await Promise.all([
    Event.countDocuments(),
    Event.countDocuments({ startDateTime: { $gt: now } }),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, ticketsSold: { $sum: '$tickets' }, revenue: { $sum: '$totalPrice' } } },
    ]),
  ]);
  return {
    totalEvents,
    upcomingEvents,
    ticketsSold: sales[0]?.ticketsSold ?? 0,
    revenue: sales[0]?.revenue ?? 0,
  };
}

export async function promoteRegisteredUser(email) {
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    throw new HttpError(400, 'A valid registered user email address is required');
  }

  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { role: 'ADMIN' } },
    { returnDocument: 'after', runValidators: true },
  );

  if (!user) {
    throw new HttpError(404, 'No registered user was found with that email address');
  }

  return user;
}
