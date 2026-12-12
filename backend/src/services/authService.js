import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';
import HttpError from '../errors/HttpError.js';
import User from '../models/User.js';
import { loginSchema, registrationSchema } from '../validation/authSchemas.js';

const bcryptSaltRounds = 12;

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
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

function parseSchema(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new HttpError(400, firstIssue.message, result.error.issues.map(({ path, message }) => ({ path, message })), 'VALIDATION_ERROR');
  }
  return result.data;
}

export async function registerUser(input = {}) {
  const { name, email, password } = parseSchema(registrationSchema, input);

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
  const { email, password } = parseSchema(loginSchema, input);

  const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  return createAuthResponse(user);
}
