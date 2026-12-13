import mongoose from 'mongoose';
import HttpError from '../errors/HttpError.js';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import { categoryValues } from '../events/categories.js';

const createFields = [
  'eventCode',
  'name',
  'description',
  'imageUrl',
  'venue',
  'screen',
  'category',
  'date',
  'startDateTime',
  'endDateTime',
  'ticketPrice',
  'totalSeats',
  'seatsAvailable',
  'maxTicketsPerBooking',
  'categoryDetails',
  'city',
];
const updateFields = createFields.filter((field) => field !== 'seatsAvailable');
const searchableTextFields = ['name', 'venue', 'category'];
const categoryAliases = {
  concert: 'CONCERT_MUSIC_FESTIVAL',
  theatre: 'COMEDY_STAGE_SHOW',
  comedy: 'COMEDY_STAGE_SHOW',
  sports: 'SPORTS',
  festival: 'CULTURAL_FESTIVAL',
  experience: 'EXPERIENCE_ATTRACTION',
  movie: 'MOVIES',
  online: 'ONLINE_HYBRID',
};
const optionalSeatingCategories = ['CULTURAL_FESTIVAL', 'EXPERIENCE_ATTRACTION'];
const seatingTypes = ['RESERVED_SEATING', 'GENERAL_ADMISSION', 'STANDING_OPEN_AREA'];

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
  if (date <= new Date()) {
    throw new HttpError(400, 'Event date cannot be in the past');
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
    description: { maxLength: 2000, transform: (value) => value },
    imageUrl: { maxLength: 2048, transform: (value) => value },
    venue: { maxLength: 120 },
    screen: { maxLength: 80 },
    category: { maxLength: 40, transform: (value) => value.toLowerCase() },
  };

  for (const [field, rules] of Object.entries(stringRules)) {
    if (Object.hasOwn(input, field)) {
      normalized[field] = normalizeText(input[field], field, rules.maxLength, rules.transform);
    }
  }

  if (Object.hasOwn(input, 'category')) {
    const requestedCategory = input.category.trim().toLowerCase();
    const category = categoryAliases[requestedCategory] ?? input.category.trim().toUpperCase();
    if (!categoryValues.includes(category)) {
      throw new HttpError(400, `Category must be one of: ${categoryValues.join(', ')}`);
    }
    normalized.category = category;
  }

  if (Object.hasOwn(input, 'categoryDetails')) {
    if (!input.categoryDetails || typeof input.categoryDetails !== 'object' || Array.isArray(input.categoryDetails)) {
      throw new HttpError(400, 'Category details must be an object');
    }
    normalized.categoryDetails = input.categoryDetails;
  }

  if (Object.hasOwn(input, 'city')) {
    normalized.city = normalizeText(input.city, 'city', 100);
  }

  if (Object.hasOwn(input, 'maxTicketsPerBooking')) {
    if (!Number.isInteger(input.maxTicketsPerBooking) || input.maxTicketsPerBooking < 1) {
      throw new HttpError(400, 'Maximum tickets per booking must be a positive whole number');
    }
    normalized.maxTicketsPerBooking = input.maxTicketsPerBooking;
  }

  if (Object.hasOwn(input, 'date') || Object.hasOwn(input, 'startDateTime')) {
    const startsAt = input.startDateTime ?? input.date;
    normalized.date = normalizeDate(startsAt);
    normalized.startDateTime = normalized.date;
  }
  if (Object.hasOwn(input, 'endDateTime')) {
    if (input.endDateTime === null || input.endDateTime === '') {
      normalized.endDateTime = null;
    } else {
      const end = new Date(input.endDateTime);
      if (Number.isNaN(end.getTime())) throw new HttpError(400, 'End date and time must be valid');
      normalized.endDateTime = end;
    }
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

  if (Object.hasOwn(input, 'totalSeats')) {
    if (!Number.isInteger(input.totalSeats) || input.totalSeats < 1) {
      throw new HttpError(400, 'Total seats must be a positive whole number');
    }
    normalized.totalSeats = input.totalSeats;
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

export async function createEvent(input = {}, createdBy) {
  const requiredFields = [
    'eventCode',
    'name',
    'venue',
    'category',
    'ticketPrice',
    'seatsAvailable',
  ];
  const eventData = normalizeFields(input, createFields, requiredFields);
  if (eventData.category === 'MOVIES') {
    throw new HttpError(400, 'Create a movie first, then schedule it in Show Management');
  }
  eventData.categoryDetails ??= {};
  if (createdBy) eventData.createdBy = createdBy;
  if (!eventData.startDateTime) {
    if (typeof input.date !== 'string') throw new HttpError(400, 'startDateTime is required');
    eventData.startDateTime = eventData.date = normalizeDate(input.date);
  }
  if (!eventData.city) throw new HttpError(400, 'city is required');
  if (eventData.endDateTime && eventData.endDateTime < eventData.startDateTime) {
    throw new HttpError(400, 'End date and time must be on or after the start date and time');
  }
  validateCategoryDetails(eventData.category, eventData.categoryDetails ?? {});
  if (optionalSeatingCategories.includes(eventData.category)) {
    const seatingType = eventData.categoryDetails.seatingType ?? 'GENERAL_ADMISSION';
    if (!seatingTypes.includes(seatingType)) throw new HttpError(400, 'Seating type is invalid');
    eventData.categoryDetails.seatingType = seatingType;
  }
  if (eventData.category === 'ONLINE_HYBRID' && eventData.categoryDetails?.mode === 'online') {
    eventData.venue = 'Online';
    eventData.city = 'Online';
  }
  if (eventData.categoryDetails?.isMultiDay && !eventData.endDateTime) {
    throw new HttpError(400, 'endDateTime is required for multi-day events');
  }
  if (!eventData.maxTicketsPerBooking) {
    eventData.maxTicketsPerBooking = ({
      CONCERT_MUSIC_FESTIVAL: 10,
      COMEDY_STAGE_SHOW: 8,
      SPORTS: 8,
      MOVIES: 10,
      ONLINE_HYBRID: 10,
    })[eventData.category] ?? 10;
  }
  if (!Object.hasOwn(eventData, 'totalSeats')) {
    eventData.totalSeats = eventData.seatsAvailable;
  }
  if (eventData.seatsAvailable > eventData.totalSeats) {
    throw new HttpError(400, 'Seats available cannot exceed total seats');
  }
  try {
    return await Event.create(eventData);
  } catch (error) {
    mapEventPersistenceError(error);
  }
}

function validateCategoryDetails(category, details) {
  const rules = {
    CONCERT_MUSIC_FESTIVAL: [{ name: 'artists', type: 'array', minItems: 1 }],
    COMEDY_STAGE_SHOW: [{ name: 'performers', type: 'array', minItems: 1 }, { name: 'language', type: 'string' }],
    MOVIES: [
      { name: 'language', type: 'string' },
      { name: 'format', type: 'string', allowed: ['2D', '3D', 'IMAX', '4DX'] },
      { name: 'certification', type: 'string', allowed: ['U', 'U/A', 'A'] },
      { name: 'durationMinutes', type: 'number' },
    ],
    SPORTS: [{ name: 'sport', type: 'string' }, { name: 'teams', type: 'array', minItems: 2 }],
    EXPERIENCE_ATTRACTION: [{ name: 'durationMinutes', type: 'number' }, { name: 'meetingPoint', type: 'string' }],
    ONLINE_HYBRID: [{ name: 'mode', type: 'string', allowed: ['online', 'hybrid'] }, { name: 'platform', type: 'string' }, { name: 'meetingLink', type: 'url' }],
  }[category] ?? [];
  if (optionalSeatingCategories.includes(category)
    && details.seatingType !== undefined && !seatingTypes.includes(details.seatingType)) {
    throw new HttpError(400, 'Category detail seatingType has an unsupported value');
  }
  for (const rule of rules) {
    const value = details[rule.name];
    if ((rule.type === 'array' && (!Array.isArray(value) || value.length < rule.minItems))
      || (rule.type === 'string' && (typeof value !== 'string' || !value.trim()))
      || (rule.type === 'number' && !Number.isFinite(value))
      || (rule.type === 'url' && (typeof value !== 'string' || !/^https?:\/\//i.test(value)))) {
      throw new HttpError(400, `Category detail ${rule.name} is required or invalid`);
    }
    if (rule.allowed && !rule.allowed.includes(value)) {
      throw new HttpError(400, `Category detail ${rule.name} has an unsupported value`);
    }
  }
}

export async function listUpcomingEvents(query = {}) {
  return searchUpcomingEvents(query);
}

export async function listAdminUpcomingEvents(adminId, now = new Date()) {
  return Event.find({
    createdBy: adminId,
    startDateTime: { $gt: now },
    category: { $in: categoryValues },
  }).sort({ startDateTime: 1 });
}

export async function getEventById(id) {
  validateEventId(id);
  const event = await Event.findById(id);
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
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
  const filter = { startDateTime: { $gt: new Date() }, category: { $in: categoryValues } };

  if (query.q !== undefined) {
    if (typeof query.q !== 'string' || !query.q.trim() || query.q.length > 100) {
      throw new HttpError(400, 'q search must be between 1 and 100 characters');
    }
    const expression = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = ['name', 'venue', 'eventCode'].map((field) => ({ [field]: expression }));
  }

  for (const field of searchableTextFields.filter((item) => item !== 'category')) {
    const value = query[field];
    if (value !== undefined) {
      if (typeof value !== 'string' || value.trim().length === 0 || value.length > 100) {
        throw new HttpError(400, `${field} search must be between 1 and 100 characters`);
      }
      filter[field] = new RegExp(escapeRegex(value.trim()), 'i');
    }
  }

  if (query.category !== undefined) {
    if (typeof query.category !== 'string' || !query.category.trim()) {
      throw new HttpError(400, 'category search must be a non-empty category');
    }
    const requestedCategory = query.category.trim().toLowerCase();
    const category = categoryAliases[requestedCategory] ?? query.category.trim().toUpperCase();
    if (!categoryValues.includes(category)) throw new HttpError(400, 'Category is invalid');
    filter.category = category;
  }

  const startDate = parseDateBound(query.fromDate ?? query.startDate, 'fromDate');
  const endDate = parseDateBound(query.toDate ?? query.endDate, 'toDate', true);
  if (startDate && endDate && startDate > endDate) {
    throw new HttpError(400, 'startDate must be on or before endDate');
  }
  if (startDate) {
    filter.startDateTime.$gte = startDate;
  }
  if (endDate) {
    filter.startDateTime.$lte = endDate;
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
  if (query.city !== undefined) {
    if (typeof query.city !== 'string' || !query.city.trim() || query.city.length > 100) {
      throw new HttpError(400, 'city search must be between 1 and 100 characters');
    }
    filter.city = new RegExp(escapeRegex(query.city.trim()), 'i');
  }
  if (query.availableOnly !== undefined) {
    if (!['true', 'false'].includes(String(query.availableOnly))) {
      throw new HttpError(400, 'availableOnly must be true or false');
    }
    if (String(query.availableOnly) === 'true') filter.seatsAvailable = { $gt: 0 };
  }

  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, 'page must be positive and limit must be between 1 and 100');
  }
  const sortField = ({ date: 'startDateTime', startDateTime: 'startDateTime', ticketPrice: 'ticketPrice', name: 'name' })[query.sort ?? 'startDateTime'];
  if (!sortField) throw new HttpError(400, 'sort must be startDateTime, ticketPrice, or name');
  const direction = query.order === 'desc' ? -1 : 1;
  if (query.order !== undefined && !['asc', 'desc'].includes(query.order)) {
    throw new HttpError(400, 'order must be asc or desc');
  }
  const [events, total] = await Promise.all([
    Event.find(filter).sort({ [sortField]: direction, _id: 1 }).skip((page - 1) * limit).limit(limit),
    Event.countDocuments(filter),
  ]);
  return { events, page, limit, total, pages: Math.ceil(total / limit) };
}

export async function updateEvent(id, input = {}) {
  validateEventId(id);
  const eventData = normalizeFields(input, updateFields);
  if (Object.keys(eventData).length === 0) {
    throw new HttpError(400, 'At least one event detail must be provided');
  }

  try {
    const existing = await Event.findById(id);
    if (!existing) throw new HttpError(404, 'Event not found');
    const updatedCategory = eventData.category ?? existing.category;
    const updatedDetails = { ...(existing.categoryDetails ?? {}), ...(eventData.categoryDetails ?? {}) };
    if (optionalSeatingCategories.includes(updatedCategory)) {
      updatedDetails.seatingType ??= 'GENERAL_ADMISSION';
      if (!seatingTypes.includes(updatedDetails.seatingType)) throw new HttpError(400, 'Seating type is invalid');
    }
    validateCategoryDetails(updatedCategory, updatedDetails);
    const updatedStart = eventData.startDateTime ?? existing.startDateTime;
    const updatedEnd = eventData.endDateTime ?? existing.endDateTime;
    if (updatedEnd && updatedEnd < updatedStart) {
      throw new HttpError(400, 'End date and time must be on or after the start date and time');
    }
    if (updatedDetails.isMultiDay && !updatedEnd) throw new HttpError(400, 'endDateTime is required for multi-day events');
    if (updatedCategory === 'ONLINE_HYBRID' && updatedDetails.mode === 'online') {
      eventData.venue = 'Online';
      eventData.city = 'Online';
    }
    if (Object.hasOwn(eventData, 'totalSeats')) {
      const alreadyBooked = existing.totalSeats - existing.seatsAvailable;
      if (eventData.totalSeats < alreadyBooked) {
        throw new HttpError(400, 'Total seats cannot be lower than tickets already booked');
      }
      if (updatedCategory === 'MOVIES') {
        const reservedSeats = existing.reservedSeats ?? [];
        if (reservedSeats.some((seat) => Number(seat.slice(1)) > eventData.totalSeats)) {
          throw new HttpError(400, 'Total seats cannot remove a booked seat');
        }
        const currentSeatMap = updatedDetails.seatMap ?? [];
        updatedDetails.seatMap = currentSeatMap.filter((seat) => Number(seat.seatNumber.slice(1)) <= eventData.totalSeats);
        const knownSeats = new Set(updatedDetails.seatMap.map((seat) => seat.seatNumber));
        for (let seatNumber = 1; seatNumber <= eventData.totalSeats; seatNumber += 1) {
          const seatId = `S${seatNumber}`;
          if (!knownSeats.has(seatId)) updatedDetails.seatMap.push({ seatNumber: seatId, seatType: 'REGULAR' });
        }
      }
      eventData.seatsAvailable = existing.seatsAvailable + eventData.totalSeats - existing.totalSeats;
    }
    if (updatedCategory === 'ONLINE_HYBRID' && updatedDetails.mode === 'online') eventData.venue = 'Online';
    eventData.categoryDetails = updatedDetails;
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

  const existing = await Event.findById(id);
  if (!existing) throw new HttpError(404, 'Event not found');
  const seatUpdate = { $inc: { seatsAvailable: input.seats, totalSeats: input.seats } };
  if (existing.category === 'MOVIES') {
    const priorSeatMap = existing.categoryDetails?.seatMap ?? [];
    const firstSeat = existing.totalSeats + 1;
    const addedSeatMap = Array.from({ length: input.seats }, (_, index) => ({
      seatNumber: `S${firstSeat + index}`,
      seatType: 'REGULAR',
    }));
    seatUpdate.$push = { 'categoryDetails.seatMap': { $each: addedSeatMap } };
    if (priorSeatMap.length === 0 && existing.totalSeats > 0) {
      seatUpdate.$push['categoryDetails.seatMap'].$each.unshift(...Array.from({ length: existing.totalSeats }, (_, index) => ({
        seatNumber: `S${index + 1}`,
        seatType: 'REGULAR',
      })));
    }
  }
  const event = await Event.findByIdAndUpdate(
    id,
    seatUpdate,
    { returnDocument: 'after', runValidators: true },
  );
  if (!event) {
    throw new HttpError(404, 'Event not found');
  }
  return event;
}
