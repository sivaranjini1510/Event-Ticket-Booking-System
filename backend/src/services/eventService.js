import mongoose from 'mongoose';
import HttpError from '../errors/HttpError.js';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';

const createFields = [
  'eventCode',
  'name',
  'venue',
  'category',
  'date',
  'ticketPrice',
  'seatsAvailable',
];
const updateFields = createFields.filter((field) => field !== 'seatsAvailable');
const searchableTextFields = ['name', 'venue', 'category'];

function assertObject(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Request data must be an object');
  }
}

function assertAllowedFields(input, allowedFields) {
  const unsupportedField = Object.keys(input).find((field) => !allowedFields.includes(field));
  if (unsupportedField) {
    throw new HttpError(400, `Unsupported event field: ${unsupportedField}`);
  }
}

function normalizeText(value, field, maxLength, transform = (text) => text) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} must be a non-empty string`);
  }

  const normalized = transform(value.trim());
  if (normalized.length === 0 || normalized.length > maxLength) {
    throw new HttpError(400, `${field} must be between 1 and ${maxLength} characters`);
  }

  return normalized;
}

function normalizeDate(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, 'Event date must be a valid date and time');
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, 'Event date must be a valid date and time');
  }

  return date;
}

function normalizeFields(input, allowedFields, requiredFields = []) {
  assertObject(input);
  assertAllowedFields(input, allowedFields);

  for (const field of requiredFields) {
    if (!Object.hasOwn(input, field)) {
      throw new HttpError(400, `${field} is required`);
    }
  }

  const normalized = {};
  const stringRules = {
    eventCode: { maxLength: 40, transform: (value) => value.toUpperCase() },
    name: { maxLength: 120 },
    venue: { maxLength: 120 },
    category: { maxLength: 40, transform: (value) => value.toLowerCase() },
  };

  for (const [field, rules] of Object.entries(stringRules)) {
    if (Object.hasOwn(input, field)) {
      normalized[field] = normalizeText(input[field], field, rules.maxLength, rules.transform);
    }
  }

  if (Object.hasOwn(input, 'date')) {
    normalized.date = normalizeDate(input.date);
  }

  if (Object.hasOwn(input, 'ticketPrice')) {
    if (typeof input.ticketPrice !== 'number' || !Number.isFinite(input.ticketPrice) || input.ticketPrice < 0) {
      throw new HttpError(400, 'Ticket price must be a non-negative number');
    }
    normalized.ticketPrice = input.ticketPrice;
  }

  if (Object.hasOwn(input, 'seatsAvailable')) {
    if (!Number.isInteger(input.seatsAvailable) || input.seatsAvailable < 0) {
      throw new HttpError(400, 'Seats available must be a non-negative whole number');
    }
    normalized.seatsAvailable = input.seatsAvailable;
  }

  return normalized;
}

function mapEventPersistenceError(error) {
  if (
    error?.code === 11000
    && (error?.keyPattern?.eventCode || error?.keyValue?.eventCode)
  ) {
    throw new HttpError(409, 'An event with this event code already exists');
  }

  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    throw new HttpError(400, 'Event details are invalid');
  }

  throw error;
}

function validateEventId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Event ID is invalid');
  }
}

export async function createEvent(input = {}) {
  const eventData = normalizeFields(input, createFields, createFields);
  try {
    return await Event.create(eventData);
  } catch (error) {
    mapEventPersistenceError(error);
  }
}

export async function listUpcomingEvents() {
  return Event.find({ date: { $gt: new Date() } }).sort({ date: 1 });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseDateBound(value, field, isEndDate = false) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${field} must be a valid date`);
  }

  let date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new HttpError(400, `${field} must be a valid date`);
    }
    if (isEndDate) {
      date.setUTCHours(23, 59, 59, 999);
    }
  } else {
    date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new HttpError(400, `${field} must be a valid date`);
    }
  }

  return date;
}

function parsePrice(value, field) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${field} must be a non-negative number`);
  }

  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) {
    throw new HttpError(400, `${field} must be a non-negative number`);
  }

  return price;
}

export async function searchUpcomingEvents(query = {}) {
  const filter = { date: { $gt: new Date() } };

  for (const field of searchableTextFields) {
    const value = query[field];
    if (value !== undefined) {
      if (typeof value !== 'string' || value.trim().length === 0 || value.length > 100) {
        throw new HttpError(400, `${field} search must be between 1 and 100 characters`);
      }
      filter[field] = new RegExp(escapeRegex(value.trim()), 'i');
    }
  }

  const startDate = parseDateBound(query.startDate, 'startDate');
  const endDate = parseDateBound(query.endDate, 'endDate', true);
  if (startDate && endDate && startDate > endDate) {
    throw new HttpError(400, 'startDate must be on or before endDate');
  }
  if (startDate) {
    filter.date.$gte = startDate;
  }
  if (endDate) {
    filter.date.$lte = endDate;
  }

  const minPrice = parsePrice(query.minPrice, 'minPrice');
  const maxPrice = parsePrice(query.maxPrice, 'maxPrice');
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new HttpError(400, 'minPrice must be less than or equal to maxPrice');
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.ticketPrice = {};
    if (minPrice !== undefined) {
      filter.ticketPrice.$gte = minPrice;
    }
    if (maxPrice !== undefined) {
      filter.ticketPrice.$lte = maxPrice;
    }
  }

  return Event.find(filter).sort({ date: 1 });
}

export async function updateEvent(id, input = {}) {
  validateEventId(id);
  const eventData = normalizeFields(input, updateFields);
  if (Object.keys(eventData).length === 0) {
    throw new HttpError(400, 'At least one event detail must be provided');
  }

  try {
    const event = await Event.findByIdAndUpdate(
      id,
      { $set: eventData },
      { returnDocument: 'after', runValidators: true },
    );
    if (!event) {
      throw new HttpError(404, 'Event not found');
    }
    return event;
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    mapEventPersistenceError(error);
  }
}

export async function deleteEvent(id) {
  validateEventId(id);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const hasBookings = await Booking.exists({ event: id }).session(session);
      if (hasBookings) {
        throw new HttpError(409, 'Events with booking history cannot be deleted');
      }

      const event = await Event.findByIdAndDelete(id).session(session);
      if (!event) {
        throw new HttpError(404, 'Event not found');
      }
    });
  } finally {
    await session.endSession();
  }
}

export async function addEventSeats(id, input = {}) {
  validateEventId(id);
  assertObject(input);
  assertAllowedFields(input, ['seats']);
  if (!Number.isInteger(input.seats) || input.seats < 1) {
    throw new HttpError(400, 'Seats must be a positive whole number');
  }

  const event = await Event.findByIdAndUpdate(
    id,
    { $inc: { seatsAvailable: input.seats } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!event) {
    throw new HttpError(404, 'Event not found');
  }
  return event;
}
