import HttpError from '../errors/HttpError.js';
import User from '../models/User.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function promoteRegisteredUser(email) {
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    throw new HttpError(400, 'A valid registered user email address is required');
  }

  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { role: 'admin' } },
    { returnDocument: 'after', runValidators: true },
  );

  if (!user) {
    throw new HttpError(404, 'No registered user was found with that email address');
  }

  return user;
}
