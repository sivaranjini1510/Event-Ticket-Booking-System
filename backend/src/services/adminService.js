import bcrypt from 'bcryptjs';
import HttpError from '../errors/HttpError.js';
import User from '../models/User.js';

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
  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await User.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: { role: 'ADMIN', passwordHash },
      $setOnInsert: { name: user?.name ?? 'Event Administrator' },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
  return admin;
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
