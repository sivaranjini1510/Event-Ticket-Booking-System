import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from './app.js';
import { connectDatabase } from './database.js';
import Event from './models/Event.js';
import User from './models/User.js';
import { promoteRegisteredUser, seedAdminAccount } from './services/adminService.js';

const jwtSecret = 'event-test-secret-with-more-than-thirty-two-characters';
const adminId = new mongoose.Types.ObjectId().toString();
const otherAdminId = new mongoose.Types.ObjectId().toString();
const adminToken = createToken('ADMIN', adminId);
const otherAdminToken = createToken('ADMIN', otherAdminId);
const userToken = createToken('USER');
let mongoReplicaSet;

function createToken(role, userId = new mongoose.Types.ObjectId().toString()) {
  return jwt.sign(
    { role },
    jwtSecret,
    { subject: userId, expiresIn: '1h' },
  );
}

function eventPayload(overrides = {}) {
  return {
    eventCode: 'EVENT-2026-001',
    name: 'Testing Event',
    venue: 'North Hall',
    city: 'Chennai',
    category: 'CONCERT_MUSIC_FESTIVAL',
    categoryDetails: { artists: ['Test Artist'] },
    date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 75,
    seatsAvailable: 40,
    ...overrides,
  };
}

function checkoutPayload(overrides = {}) {
  const defaultDetails = {
    organizationName: 'Incubyte',
    designation: 'Engineer',
    sessionSelection: 'Keynote',
    ...(overrides.tickets > 1 ? { participantDetails: 'Taylor Guest, Sam Guest' } : {}),
  };
  return {
    fullName: 'Taylor Guest',
    email: 'taylor@gmail.com',
    phoneNumber: '+919876543210',
    tickets: 1,
    selectedSeats: Array.from({ length: overrides.tickets ?? 1 }, (_, index) => `S${index + 1}`),
    ticketType: 'GENERAL',
    paymentMethod: 'demo_card',
    ...overrides,
    additionalDetails: { ...defaultDetails, ...(overrides.additionalDetails ?? {}) },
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
  await mongoose.connection.db.collection('bookings').deleteMany({});
  await mongoose.connection.db.collection('event_ticket_accounts').deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoReplicaSet?.stop();
});

describe('Event API authorization', () => {
  it('provides event and sales statistics only to admins', async () => {
    const event = await asUser('post', '/api/events', adminToken).send(eventPayload({ ticketPrice: 75 }));
    await asUser('post', `/api/events/${event.body._id}/book`, userToken).send(checkoutPayload({ tickets: 2, additionalDetails: { participantDetails: 'Taylor Guest, Sam Guest' } }));

    const adminResponse = await asUser('get', '/api/admin/stats', adminToken);
    const userResponse = await asUser('get', '/api/admin/stats', userToken);

    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body).toMatchObject({ totalEvents: 1, ticketsSold: 2, revenue: 150 });
    expect(adminResponse.body.upcomingEvents).toBe(1);
    expect(userResponse.status).toBe(403);
  });

  it('seeds an admin account from explicit environment credentials', async () => {
    const account = await seedAdminAccount('OPERATIONS@gmail.com', 'Secure@admin123');

    expect(account.email).toBe('operations@gmail.com');
    expect(account.role).toBe('ADMIN');
    expect(account.passwordHash).toBeUndefined();
    const stored = await User.findById(account.id).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Secure@admin123');
  });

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
    expect(promoted.role).toBe('ADMIN');
    expect((await User.findById(user.id)).role).toBe('ADMIN');
  });

  it('does not promote an account that does not exist', async () => {
    await expect(promoteRegisteredUser('missing@example.com'))
      .rejects.toMatchObject({ status: 404 });
  });
});

describe('Event API', () => {
  it('lists only upcoming events created by the signed-in admin', async () => {
    await asUser('post', '/api/events', adminToken).send(eventPayload({ eventCode: 'OWN-001' }));
    await asUser('post', '/api/events', otherAdminToken).send(eventPayload({ eventCode: 'OTHER-001' }));
    await Event.create({
      ...eventPayload({ eventCode: 'OWN-PAST-001', date: new Date(Date.now() - 60_000).toISOString() }),
      startDateTime: new Date(Date.now() - 60_000),
      createdBy: adminId,
      totalSeats: 40,
    });

    const response = await asUser('get', '/api/events/mine', adminToken);
    const userResponse = await asUser('get', '/api/events/mine', userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.eventCode)).toEqual(['OWN-001']);
    expect(response.body[0].createdBy).toBe(adminId);
    expect(userResponse.status).toBe(403);
  });

  it('publishes the category groups and field schemas for dynamic event forms', async () => {
    const response = await asUser('get', '/api/events/categories', userToken);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(3);
    const categories = response.body.flatMap((group) => group.categories);
    expect(categories).toHaveLength(7);
    expect(categories.map((category) => category.value)).not.toEqual(expect.arrayContaining([
      'NIGHTLIFE_CELEBRATION', 'WORKSHOP_CLASS', 'CONFERENCE_SUMMIT',
    ]));
    expect(categories.find((category) => category.value === 'MOVIES').label).toBe('Movies');
    expect(categories.find((category) => category.value === 'MOVIES').fields)
      .toEqual(expect.arrayContaining([expect.objectContaining({ name: 'format', required: true })]));
    expect(response.body.flatMap((group) => group.categories)
      .find((category) => category.value === 'ONLINE_HYBRID').fields)
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'meetingLink', required: true, private: true }),
      ]));
  });

  it('creates an event for an admin with normalized event code and category', async () => {
    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({
        eventCode: ' mov-2026-001 ',
        name: 'Movie Premiere',
        category: ' Movies ',
        categoryDetails: { language: 'Tamil', format: 'IMAX', certification: 'UA', durationMinutes: 150 },
      }));

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      eventCode: 'MOV-2026-001',
      name: 'Movie Premiere',
      venue: 'North Hall',
      category: 'MOVIES',
      ticketPrice: 75,
      seatsAvailable: 40,
    });
    expect(response.body._id).toBeTruthy();
  });

  it('rejects duplicate event codes without creating a second event', async () => {
    await asUser('post', '/api/events', adminToken).send(eventPayload());

    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: 'event-2026-001' }));

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/event code/i);
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(1);
  });

  it('rejects duplicate event codes on update and protects already-booked seats', async () => {
    const first = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: 'UPDATE-001' }));
    const second = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ eventCode: 'UPDATE-002' }));
    await asUser('post', `/api/events/${first.body._id}/book`, userToken).send(checkoutPayload({ tickets: 2, additionalDetails: { participantDetails: 'Taylor Guest, Sam Guest' } }));

    const duplicate = await asUser('put', `/api/events/${second.body._id}`, adminToken)
      .send({ eventCode: 'UPDATE-001' });
    const tooFewSeats = await asUser('put', `/api/events/${first.body._id}`, adminToken)
      .send({ totalSeats: 1 });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toMatch(/event code/i);
    expect(tooFewSeats.status).toBe(400);
    expect(tooFewSeats.body.message).toMatch(/already booked/i);
    expect((await mongoose.connection.db.collection('events').findOne({ _id: new mongoose.Types.ObjectId(first.body._id) })).seatsAvailable)
      .toBe(38);
  });

  it('rejects invalid event details', async () => {
    const response = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ ticketPrice: -1, seatsAvailable: 2.5 }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(0);
  });

  it('requires category-specific details and a valid end time for multi-day events', async () => {
    const missingTeams = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({ category: 'SPORTS', categoryDetails: { sport: 'Cricket', teams: ['Chennai'] } }));
    const missingEnd = await asUser('post', '/api/events', adminToken)
      .send(eventPayload({
        category: 'CONCERT_MUSIC_FESTIVAL',
        categoryDetails: { artists: ['A. R. Rahman'], isMultiDay: true },
      }));

    expect(missingTeams.status).toBe(400);
    expect(missingTeams.body.message).toMatch(/teams/i);
    expect(missingEnd.status).toBe(400);
    expect(missingEnd.body.message).toMatch(/endDateTime/i);
  });

  it('keeps online meeting links private until a user confirms a booking', async () => {
    const secretMeetingLink = 'https://example.com/meeting/private';
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload({
      category: 'ONLINE_HYBRID',
      venue: 'Online',
      city: 'Online',
      categoryDetails: { mode: 'online', platform: 'Zoom', meetingLink: secretMeetingLink },
    }));
    const publicEvent = await asUser('get', `/api/events/${created.body._id}`, userToken);
    const booking = await asUser('post', `/api/events/${created.body._id}/book`, userToken)
      .send(checkoutPayload({ additionalDetails: { participationMode: 'Online' } }));

    expect(created.body.venue).toBe('Online');
    expect(created.body.categoryDetails.meetingLink).toBeUndefined();
    expect(publicEvent.body.categoryDetails.meetingLink).toBeUndefined();
    expect(booking.body.eventSnapshot.meetingLink).toBe(secretMeetingLink);
  });

  it('stores attendee, category, ticket, and demo payment details with the calculated total', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());
    const response = await asUser('post', `/api/events/${created.body._id}/book`, userToken).send({
      ...checkoutPayload({
        tickets: 2,
        additionalDetails: {
          participantDetails: 'Taylor Guest, Sam Guest',
          organizationName: 'Incubyte',
          designation: 'Engineer',
          sessionSelection: 'Keynote',
        },
      }),
      ticketType: 'VIP',
      preferredSeating: 'Front section',
      paymentMethod: 'demo_upi',
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      tickets: 2,
      ticketType: 'VIP',
      unitPrice: 131.25,
      totalPrice: 262.5,
      paymentMethod: 'demo_upi',
      paymentStatus: 'succeeded',
      attendee: {
        fullName: 'Taylor Guest', email: 'taylor@gmail.com', phoneNumber: '+919876543210',
      },
      preferredSeating: 'Front section',
      additionalDetails: {
        organizationName: 'Incubyte', designation: 'Engineer', sessionSelection: 'Keynote',
      },
    });
    expect(response.body.bookingReference).toMatch(/^BK-/);
    expect(response.body.qrPayload).toBe(`EVENT-TICKET:${response.body.bookingReference}`);
    expect(await mongoose.connection.db.collection('bookings').countDocuments()).toBe(1);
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
    expect(response.body.events.map((event) => event.eventCode)).toEqual(['SOON-001', 'LATER-001']);
  });

  it('searches upcoming events by name, venue, category, date, and price', async () => {
    const matchingDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const startDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString();
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'JAZZ-001',
      name: 'Community Jazz Night',
      venue: 'North Hall',
      category: 'CONCERT_MUSIC_FESTIVAL',
      categoryDetails: { artists: ['A. R. Rahman'] },
      date: matchingDate,
      ticketPrice: 75,
    }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'SPORT-001',
      name: 'Community Sports Day',
      venue: 'South Field',
      category: 'SPORTS',
      date: matchingDate,
      ticketPrice: 20,
    }));

    const response = await asUser('get', '/api/events/search', userToken).query({
      name: 'jazz',
      venue: 'north',
      category: 'CONCERT_MUSIC_FESTIVAL',
      startDate,
      endDate,
      minPrice: 70,
      maxPrice: 80,
    });

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.events[0].eventCode).toBe('JAZZ-001');
  });

  it('rejects invalid search ranges', async () => {
    const response = await asUser('get', '/api/events/search', userToken)
      .query({ startDate: 'not-a-date', minPrice: 100, maxPrice: 50 });

    expect(response.status).toBe(400);
    expect(response.body.message).toBeTruthy();
  });

  it('searches by code and city, filters availability, and paginates sorted results', async () => {
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'CITY-001', city: 'Bengaluru', ticketPrice: 100, seatsAvailable: 5,
    }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'CITY-002', city: 'Bengaluru', ticketPrice: 200, seatsAvailable: 5,
    }));
    await asUser('post', '/api/events', adminToken).send(eventPayload({
      eventCode: 'CITY-003', city: 'Bengaluru', ticketPrice: 300, seatsAvailable: 0,
    }));

    const response = await asUser('get', '/api/events/search', userToken).query({
      q: 'CITY-', city: 'bengaluru', availableOnly: 'true', page: 1, limit: 1, sort: 'ticketPrice', order: 'desc',
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
    expect(response.body.events[0].eventCode).toBe('CITY-002');
  });

  it('allows admins to update, delete, and add seats', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());
    const updateResponse = await asUser('put', `/api/events/${created.body._id}`, adminToken)
      .send({ name: 'Updated Event' });
    const addSeatsResponse = await asUser('post', `/api/events/${created.body._id}/add-seats`, adminToken)
      .send({ seats: 7 });
    const deleteResponse = await asUser('delete', `/api/events/${created.body._id}`, adminToken);

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.name).toBe('Updated Event');
    expect(addSeatsResponse.status).toBe(200);
    expect(addSeatsResponse.body.seatsAvailable).toBe(47);
    expect(addSeatsResponse.body.totalSeats).toBe(47);
    expect(deleteResponse.status).toBe(204);
    expect(await mongoose.connection.db.collection('events').countDocuments()).toBe(0);
  });

  it('blocks event management actions for regular users', async () => {
    const created = await asUser('post', '/api/events', adminToken).send(eventPayload());
    const updateResponse = await asUser('put', `/api/events/${created.body._id}`, userToken)
      .send({ name: 'Unauthorized Update' });
    const addSeatsResponse = await asUser('post', `/api/events/${created.body._id}/add-seats`, userToken)
      .send({ seats: 2 });

    expect(updateResponse.status).toBe(403);
    expect(addSeatsResponse.status).toBe(403);
    expect((await mongoose.connection.db.collection('events').findOne({ _id: new mongoose.Types.ObjectId(created.body._id) })).name)
      .toBe('Testing Event');
  });
});
