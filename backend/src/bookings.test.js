import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from './app.js';
import { connectDatabase } from './database.js';
import Event from './models/Event.js';

const jwtSecret = 'booking-test-secret-with-more-than-thirty-two-characters';
const ownerId = new mongoose.Types.ObjectId().toString();
const otherUserId = new mongoose.Types.ObjectId().toString();
const adminId = new mongoose.Types.ObjectId().toString();
const ownerToken = createToken(ownerId);
const otherUserToken = createToken(otherUserId);
const adminToken = jwt.sign(
  { role: 'ADMIN' },
  jwtSecret,
  { subject: adminId, expiresIn: '1h' },
);
let mongoReplicaSet;

function createToken(userId) {
  return jwt.sign({ role: 'USER' }, jwtSecret, { subject: userId, expiresIn: '1h' });
}

function requestAs(method, path, token) {
  return request(app)[method](path).set('Authorization', `Bearer ${token}`);
}

function checkoutPayload(tickets = 1) {
  return {
    fullName: 'Taylor Guest',
    email: 'taylor@gmail.com',
    phoneNumber: '+919876543210',
    tickets,
    selectedSeats: Array.from({ length: tickets }, (_, index) => `S${index + 1}`),
    ticketType: 'GENERAL',
    paymentMethod: 'demo_card',
    additionalDetails: tickets > 1 ? { participantDetails: 'Taylor Guest, Sam Guest' } : {},
  };
}

async function createEvent(overrides = {}) {
  return Event.create({
    eventCode: `BOOK-${new mongoose.Types.ObjectId().toString().slice(-8)}`,
    name: 'Booking Test Event',
    venue: 'North Hall',
    city: 'Chennai',
    category: 'CONCERT_MUSIC_FESTIVAL',
    date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ticketPrice: 25,
    seatsAvailable: 5,
    ...overrides,
  });
}

beforeAll(async () => {
  process.env.JWT_SECRET = jwtSecret;
  mongoReplicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(mongoReplicaSet.getUri());
}, 120_000);

afterEach(async () => {
  await Promise.all([
    mongoose.connection.db.collection('bookings').deleteMany({}),
    mongoose.connection.db.collection('events').deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoReplicaSet?.stop();
});

describe('Booking API authentication', () => {
  it('requires authentication for booking and booking history', async () => {
    const event = await createEvent();

    const bookResponse = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send(checkoutPayload(1));
    const historyResponse = await request(app).get('/api/bookings/me');

    expect(bookResponse.status).toBe(401);
    expect(historyResponse.status).toBe(401);
  });
});

describe('POST /api/events/:id/book', () => {
  it('does not allow admins to book tickets', async () => {
    const event = await createEvent({ seatsAvailable: 5 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, adminToken)
      .send(checkoutPayload(1));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(403);
    expect(storedEvent.seatsAvailable).toBe(5);
  });

  it('creates a confirmed booking and decreases seats by the requested count', async () => {
    const event = await createEvent({ ticketPrice: 19.5, seatsAvailable: 5 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(3));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      user: ownerId,
      event: event.id,
      tickets: 3,
      selectedSeats: ['S1', 'S2', 'S3'],
      totalPrice: 58.5,
      status: 'confirmed',
      unitPrice: 19.5,
    });
    expect(response.body.bookingReference).toMatch(/^BK-[A-Z0-9]{6}$/);
    expect(response.body.bookedAt).toBeTruthy();
    expect(response.body.eventSnapshot).toMatchObject({
      eventCode: event.eventCode,
      name: event.name,
      ticketPrice: 19.5,
    });
    expect(storedEvent.seatsAvailable).toBe(2);
    expect(storedEvent.reservedSeats).toEqual(['S1', 'S2', 'S3']);
  });

  it('stores the price charged at booking time and rounds currency totals to cents', async () => {
    const event = await createEvent({ ticketPrice: 0.1, seatsAvailable: 4 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(3));
    await Event.updateOne({ _id: event._id }, { $set: { ticketPrice: 99 } });
    const historyResponse = await requestAs('get', '/api/bookings/me', ownerToken);

    expect(response.body.totalPrice).toBe(0.3);
    expect(historyResponse.body[0].totalPrice).toBe(0.3);
    expect(historyResponse.body[0].eventSnapshot.ticketPrice).toBe(0.1);
  });

  it.each([null, 0, -1, 1.5, '2'])('rejects invalid ticket count %s without changing seats', async (tickets) => {
    const event = await createEvent({ seatsAvailable: 5 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(tickets));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(400);
    expect(storedEvent.seatsAvailable).toBe(5);
  });

  it('rejects a missing ticket count without changing seats', async () => {
    const event = await createEvent({ seatsAvailable: 5 });
    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken).send({});
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(400);
    expect(storedEvent.seatsAvailable).toBe(5);
  });

  it('rejects a booking that exceeds available seats without changing capacity', async () => {
    const event = await createEvent({ seatsAvailable: 2 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(3));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/seats/i);
    expect(storedEvent.seatsAvailable).toBe(2);
  });

  it('rejects bookings above the event ticket limit without changing capacity', async () => {
    const event = await createEvent({ seatsAvailable: 5, maxTicketsPerBooking: 2 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(3));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/maximum.*2|2.*maximum/i);
    expect(storedEvent.seatsAvailable).toBe(5);
  });

  it('rejects a booking when the event has already started', async () => {
    const event = await createEvent({ date: new Date(Date.now() - 60_000), seatsAvailable: 4 });

    const response = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(1));
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/past|started/i);
    expect(storedEvent.seatsAvailable).toBe(4);
  });

  it('does not oversell when ten requests compete for the last three seats', async () => {
    const event = await createEvent({ seatsAvailable: 3, totalSeats: 3, maxTicketsPerBooking: 10 });

    const responses = await Promise.all(Array.from({ length: 10 }, (_, index) =>
      requestAs('post', `/api/events/${event.id}/book`, index % 2 ? ownerToken : otherUserToken)
        .send({ ...checkoutPayload(1), selectedSeats: [`S${(index % 3) + 1}`] })));
    const storedEvent = await Event.findById(event.id);
    const bookings = await mongoose.connection.db.collection('bookings').find({ event: event._id }).toArray();

    expect(responses.filter((response) => response.status === 201)).toHaveLength(3);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(7);
    expect(storedEvent.seatsAvailable).toBe(0);
    expect(bookings).toHaveLength(3);
  });
});

describe('GET /api/bookings/me', () => {
  it('does not allow admins to access customer booking history', async () => {
    const response = await requestAs('get', '/api/bookings/me', adminToken);

    expect(response.status).toBe(403);
  });

  it('returns only the logged-in user bookings', async () => {
    const event = await createEvent();
    await requestAs('post', `/api/events/${event.id}/book`, ownerToken).send(checkoutPayload(1));
    await requestAs('post', `/api/events/${event.id}/book`, otherUserToken).send(checkoutPayload(1));

    const response = await requestAs('get', '/api/bookings/me', ownerToken);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].user).toBe(ownerId);
    expect(response.body[0].eventSnapshot.name).toBe(event.name);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('does not allow admins to cancel customer bookings', async () => {
    const event = await createEvent();
    const bookingResponse = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(1));

    const response = await requestAs(
      'post',
      `/api/bookings/${bookingResponse.body._id}/cancel`,
      adminToken,
    );
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(403);
    expect(storedEvent.seatsAvailable).toBe(4);
  });

  it('allows only the booking owner to cancel', async () => {
    const event = await createEvent();
    const bookingResponse = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(2));

    const response = await requestAs(
      'post',
      `/api/bookings/${bookingResponse.body._id}/cancel`,
      otherUserToken,
    );
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(403);
    expect(storedEvent.seatsAvailable).toBe(3);
  });

  it('cancels once, marks the booking cancelled, and restores its seats', async () => {
    const event = await createEvent({ seatsAvailable: 6 });
    const bookingResponse = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(3));

    const firstCancellation = await requestAs(
      'post',
      `/api/bookings/${bookingResponse.body._id}/cancel`,
      ownerToken,
    );
    const secondCancellation = await requestAs(
      'post',
      `/api/bookings/${bookingResponse.body._id}/cancel`,
      ownerToken,
    );
    const storedEvent = await Event.findById(event.id);

    expect(firstCancellation.status).toBe(200);
    expect(firstCancellation.body.status).toBe('cancelled');
    expect(firstCancellation.body.cancelledAt).toBeTruthy();
    expect(secondCancellation.status).toBe(409);
    expect(storedEvent.seatsAvailable).toBe(6);
  });

  it('prevents cancellation after an event starts', async () => {
    const event = await createEvent({ seatsAvailable: 4 });
    const bookingResponse = await requestAs('post', `/api/events/${event.id}/book`, ownerToken)
      .send(checkoutPayload(2));
    await Event.updateOne({ _id: event._id }, { $set: { date: new Date(Date.now() - 60_000) } });

    const response = await requestAs(
      'post',
      `/api/bookings/${bookingResponse.body._id}/cancel`,
      ownerToken,
    );
    const storedEvent = await Event.findById(event.id);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/started/i);
    expect(storedEvent.seatsAvailable).toBe(2);
  });
});
