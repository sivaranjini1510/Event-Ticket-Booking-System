import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from './app.js';
import { connectDatabase } from './database.js';

const jwtSecret = 'test-secret-with-more-than-thirty-two-characters';
const validRegistration = {
  name: 'Taylor Guest',
  email: 'Taylor@example.com',
  password: 'secure-password-123',
};

let mongoServer;

beforeAll(async () => {
  process.env.JWT_SECRET = jwtSecret;
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongoServer.getUri();
  await connectDatabase();
}, 120_000);

afterEach(async () => {
  await mongoose.connection.db.collection('users').deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

describe('POST /api/auth/register', () => {
  it('creates a regular user with a hashed password and returns a JWT', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, role: 'admin' });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Taylor Guest',
      email: 'taylor@example.com',
      role: 'user',
    });
    expect(response.body.user.id).toBeTruthy();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const claims = jwt.verify(response.body.token, jwtSecret);
    expect(claims.sub).toBe(response.body.user.id);
    expect(claims.role).toBe('user');

    const storedUser = await mongoose.connection.db
      .collection('users')
      .findOne({ email: 'taylor@example.com' });
    expect(storedUser.passwordHash).not.toBe(validRegistration.password);
    expect(await bcrypt.compare(validRegistration.password, storedUser.passwordHash)).toBe(true);
  });

  it('rejects invalid registration data without creating a user', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
    expect(await mongoose.connection.db.collection('users').countDocuments()).toBe(0);
  });

  it('rejects duplicate email addresses regardless of letter case', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'TAYLOR@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/email/i);
    expect(await mongoose.connection.db.collection('users').countDocuments()).toBe(1);
  });
});

describe('POST /api/auth/login', () => {
  it('authenticates the normalized email and password', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'TAYLOR@example.com', password: validRegistration.password });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('taylor@example.com');
    expect(response.body.token).toBeTruthy();
  });

  it('returns the same unauthorized error for an incorrect password', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: validRegistration.email, password: 'incorrect-password' });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });
});
