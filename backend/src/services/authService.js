import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import HttpError from '../errors/HttpError.js';
import User from '../models/User.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const bcryptSaltRounds = 12;

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }

  return secret;
}

function createAuthResponse(user) {
  const token = jwt.sign(
    { role: user.role },
    getJwtSecret(),
    { subject: user.id, expiresIn: '1h' },
  );

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  };
}

function validateCredentials({ name, email, password }, includeName) {
  if (includeName && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80)) {
    throw new HttpError(400, 'Name must be between 2 and 80 characters');
  }

  if (!emailPattern.test(normalizeEmail(email))) {
    throw new HttpError(400, 'A valid email address is required');
  }

  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new HttpError(400, 'Password must be between 8 and 72 bytes');
  }
}

export async function registerUser(input = {}) {
  const { name, email, password } = input;
  validateCredentials({ name, email, password }, true);

  const passwordHash = await bcrypt.hash(password, bcryptSaltRounds);

  try {
    const user = await User.create({
      name: name.trim(),
      email: normalizeEmail(email),
      passwordHash,
    });

    return createAuthResponse(user);
  } catch (error) {
    if (error?.code === 11000 && error?.keyPattern?.email) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    if (error?.name === 'ValidationError') {
      throw new HttpError(400, 'Registration details are invalid');
    }

    throw error;
  }
}

export async function loginUser(input = {}) {
  const { email, password } = input;
  validateCredentials({ email, password }, false);

  const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }

  return createAuthResponse(user);
}
