import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from './app.js';
import { connectDatabase } from './database.js';
import { bcryptPasswordInput } from './security/bcryptPassword.js';
import User from './models/User.js';

const jwtSecret = 'test-secret-with-more-than-thirty-two-characters';
const validRegistration = {
  name: 'Taylor Guest',
  email: 'Taylor@gmail.com',
  password: 'Secure@password123',
};

let mongoServer;

beforeAll(async () => {
  process.env.JWT_SECRET = jwtSecret;
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongoServer.getUri();
  await connectDatabase();
}, 120_000);

afterEach(async () => {
  await mongoose.connection.db.collection('event_ticket_accounts').deleteMany({});
});

it('rejects non-Gmail email addresses', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ ...validRegistration, email: 'taylor@example.org' });

  expect(response.status).toBe(400);
  expect(response.body.message).toMatch(/gmail\.com/i);
  expect(await mongoose.connection.db.collection('event_ticket_accounts').countDocuments()).toBe(0);
});

it('requires a special character in the password', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ ...validRegistration, password: 'Securepassword123' });

  expect(response.status).toBe(400);
  expect(response.body.message).toMatch(/special character/i);
  expect(await mongoose.connection.db.collection('event_ticket_accounts').countDocuments()).toBe(0);
});

describe('registration password policy', () => {
  it.each([
    ['missing uppercase', 'secure@password123'],
    ['missing lowercase', 'SECURE@PASSWORD123'],
    ['missing digit', 'Secure@password'],
    ['contains whitespace', 'Secure@pass word1'],
    ['longer than 64 characters', `Secure@1${'a'.repeat(64)}`],
  ])('rejects a password that is %s', async (_reason, password) => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, password });

    expect(response.status).toBe(400);
    expect(await mongoose.connection.db.collection('event_ticket_accounts').countDocuments()).toBe(0);
  });
});

it('rejects names longer than 50 characters', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ ...validRegistration, name: 'A'.repeat(51) });

  expect(response.status).toBe(400);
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
      email: 'taylor@gmail.com',
      role: 'USER',
    });
    expect(response.body.user.id).toBeTruthy();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const claims = jwt.verify(response.body.token, jwtSecret);
    expect(claims.sub).toBe(response.body.user.id);
    expect(claims.role).toBe('USER');

    const storedUser = await mongoose.connection.db
      .collection('event_ticket_accounts')
      .findOne({ email: 'taylor@gmail.com' });
    expect(storedUser.passwordHash).not.toBe(validRegistration.password);
    expect(await bcrypt.compare(bcryptPasswordInput(validRegistration.password), storedUser.passwordHash)).toBe(true);
  });

  it('rejects invalid registration data without creating a user', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
    expect(await mongoose.connection.db.collection('event_ticket_accounts').countDocuments()).toBe(0);
  });

  it('rejects duplicate email addresses regardless of letter case', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'TAYLOR@GMAIL.COM' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/email/i);
    expect(await mongoose.connection.db.collection('event_ticket_accounts').countDocuments()).toBe(1);
  });
});

describe('POST /api/auth/login', () => {
  it('distinguishes long Unicode passwords beyond bcrypt’s 72-byte input limit', async () => {
    const password = `Aa1!${'界'.repeat(24)}Xx`;
    const differentPassword = `Aa1!${'界'.repeat(24)}Yy`;
    await request(app).post('/api/auth/register').send({ ...validRegistration, password });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: validRegistration.email, password: differentPassword });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('migrates legacy raw bcrypt password hashes after a successful login', async () => {
    const password = 'Legacy@Password123';
    const user = await User.create({
      name: 'Legacy Account',
      email: 'legacy@gmail.com',
      passwordHash: await bcrypt.hash(password, 12),
    });
    await mongoose.connection.db.collection('event_ticket_accounts').updateOne(
      { _id: user._id },
      { $set: { role: 'user' }, $unset: { passwordScheme: 1 } },
    );

    const response = await request(app).post('/api/auth/login').send({ email: user.email, password });
    const migrated = await User.findById(user.id).select('+passwordHash +passwordScheme');

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('USER');
    expect((await User.findById(user.id)).role).toBe('USER');
    expect(migrated.passwordScheme).toBe('bcrypt-sha256-v1');
    expect(await bcrypt.compare(bcryptPasswordInput(password), migrated.passwordHash)).toBe(true);
  });

  it('authenticates the normalized email and password', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'TAYLOR@GMAIL.COM', password: validRegistration.password });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('taylor@gmail.com');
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
