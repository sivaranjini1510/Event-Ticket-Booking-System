import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from './app.js';
import { connectDatabase } from './database.js';
import User from './models/User.js';
import { promoteRegisteredUser } from './services/adminService.js';

const jwtSecret = 'event-test-secret-with-more-than-thirty-two-characters';
const adminToken = createToken('admin');
const userToken = createToken('user');
let mongoReplicaSet;

function createToken(role) {
  return jwt.sign(
    { role },
    jwtSecret,
    { subject: new mongoose.Types.ObjectId().toString(), expiresIn: '1h' },
  );
}

function eventPayload(overrides = {}) {
  return {
    eventCode: 'CONF-2026-001',
    name: 'Testing Conference',
    venue: 'North Hall',
    category: 'conference',
    date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 75,
    seatsAvailable: 40,
    ...overrides,
  };
}

function asUser(method, path, token) {
  return request(app)[method](path).set('Authorization', `Bearer ${token}`);
}

beforeAll(async () => {
  process.env.JWT_SECRET = jwtSecret;
  mongoReplicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(mongoReplicaSet.getUri());
}, 120_000);

afterEach(async () => {
  await mongoose.connection.db.collection('events').deleteMany({});
  await mongoose.connection.db.collection('users').deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoReplicaSet?.stop();
});

describe('Event API authorization', () => {
  it('requires a valid bearer token for event listing and search', async () => {
    const listResponse = await request(app).get('/api/events');
    const searchResponse = await request(app).get('/api/events/search');
    const invalidTokenResponse = await asUser('get', '/api/events', 'invalid.token.value');

    expect(listResponse.status).toBe(401);
    expect(searchResponse.status).toBe(401);
    expect(invalidTokenResponse.status).toBe(401);
  });

  it('allows authenticated users to list events but reserves event management for admins', async () => {
    const listResponse = await asUser('get', '/api/events', userToken);
    const createResponse = await asUser('post', '/api/events', userToken).send(eventPayload());

    expect(listResponse.status).toBe(200);
    expect(createResponse.status).toBe(403);
  });

  it('promotes an existing registered account without exposing a public role grant', async () => {
    const user = await User.create({
      name: 'Registered User',
      email: 'member@example.com',
      passwordHash: 'already-hashed',
    });

    const promoted = await promoteRegisteredUser(' MEMBER@example.com ');

    expect(promoted.id).toBe(user.id);
    expect(promoted.role).toBe('admin');
    expect((await User.findById(user.id)).role).toBe('admin');
  });

  it('does not promote an account that does not exist', async () => {
    await expect(promoteRegisteredUser('missing@example.com'))
      .rejects.toMatchObject({ status: 404 });
  });
});

describe('Event API', () => {
  it('creates an event for an admin with normalized event code and category', async () => {
    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: ' conf-2026-001 ', category: ' Conference ' }));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      eventCode: 'CONF-2026-001',
      name: 'Testing Conference',
      venue: 'North Hall',
      category: 'conference',
      ticketPrice: 75,
      seatsAvailable: 40,
    });
    expect(response.body._id).toBeTruthy();
  });

  it('rejects duplicate event codes without creating a second event', async () => {
    await asUser('post', '/api/events', adminToken).send(eventPayload());

    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: 'conf-2026-001' }));

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/event code/i);
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(1);
  });

  it('rejects invalid event details', async () => {
    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ ticketPrice: -1, seatsAvailable: 2.5 }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(0);
  });

  it('lists only upcoming events in date order', async () => {
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const later = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    await asUser('post', '/api/events', adminToken).send(eventPayload({ eventCode: 'LATER-001', date: later }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({ eventCode: 'PAST-001', date: past }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({ eventCode: 'SOON-001', date: soon }));

    const response = await asUser('get', '/api/events', userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.eventCode)).toEqual(['SOON-001', 'LATER-001']);
  });

  it('searches upcoming events by name, venue, category, date, and price', async () => {
    const matchingDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const startDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString();
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'JAZZ-001',
      name: 'Community Jazz Night',
      venue: 'North Hall',
      category: 'concert',
      date: matchingDate,
      ticketPrice: 75,
    }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'SPORT-001',
      name: 'Community Sports Day',
      venue: 'South Field',
      category: 'sports',
      date: matchingDate,
      ticketPrice: 20,
    }));

    const response = await asUser('get', '/api/events/search', userToken).query({
      name: 'jazz',
      venue: 'north',
      category: 'concert',
      startDate,
      endDate,
      minPrice: 70,
      maxPrice: 80,
    });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe('JAZZ-001');
  });

  it('rejects invalid search ranges', async () => {
    const response = await asUser('get', '/api/events/search', userToken)
      .query({ startDate: 'not-a-date', minPrice: 100, maxPrice: 50 });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
  });

  it('updates event details but prevents duplicate event codes', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());
    await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: 'CONF-2026-002' }));

    const updateResponse = await asUser('put', `/api/events/${created.body._id}`, adminToken)
      .send({ name: 'Updated Conference' });
    const duplicateResponse = await asUser('put', `/api/events/${created.body._id}`, adminToken)
      .send({ eventCode: 'CONF-2026-002' });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.name).toBe('Updated Conference');
    expect(duplicateResponse.status).toBe(409);

    const capacityUpdate = await asUser('put', `/api/events/${created.body._id}`, adminToken)
      .send({ seatsAvailable: 100 });
    expect(capacityUpdate.status).toBe(400);
  });

  it('adds only a positive whole number of seats for an admin', async () => {
    const created = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ seatsAvailable: 5 }));

    const added = await asUser('post', `/api/events/${created.body._id}/add-seats`, adminToken)
      .send({ seats: 7 });
    const invalid = await asUser('post', `/api/events/${created.body._id}/add-seats`, adminToken)
      .send({ seats: 1.5 });
    const stored = await mongoose.connection.db.collection('events').findOne({ _id: new mongoose.Types.ObjectId(created.body._id) });

    expect(added.status).toBe(200);
    expect(added.body.seatsAvailable).toBe(12);
    expect(invalid.status).toBe(400);
    expect(stored.seatsAvailable).toBe(12);
  });

  it('deletes an event for an admin', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());

    const response = await asUser('delete', `/api/events/${created.body._id}`, adminToken);

    expect(response.status).toBe(204);
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(0);
  });

  it('prevents deleting an event that has booking history', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());
    await mongoose.connection.db.collection('bookings').insertOne({
      user: new mongoose.Types.ObjectId(),
      event: new mongoose.Types.ObjectId(created.body._id),
      tickets: 1,
      totalPrice: 75,
      bookedAt: new Date(),
      status: 'confirmed',
    });

    const response = await asUser('delete', `/api/events/${created.body._id}`, adminToken);

    expect(response.status).toBe(409);
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(1);
  });
});
