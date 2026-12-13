import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import HttpError from '../errors/HttpError.js';

const bookingReference = () => `BK-${Array.from({ length: 6 }, () => randomInt(36).toString(36)).join('').toUpperCase()}`;

function validateId(id, label) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, `${label} is invalid`);
  }
}

function validateTicketCount(tickets) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new HttpError(400, 'Ticket count must be a positive whole number');
  }
}

function validateSelectedSeats(selectedSeats, tickets, event) {
  if (!Array.isArray(selectedSeats) || selectedSeats.length !== tickets
    || selectedSeats.some((seat) => typeof seat !== 'string' || !/^S[1-9]\d*$/.test(seat))
    || new Set(selectedSeats).size !== selectedSeats.length
    || selectedSeats.some((seat) => Number(seat.slice(1)) < 1 || Number(seat.slice(1)) > event.totalSeats)) {
    throw new HttpError(400, 'Select exactly one valid seat for each ticket');
  }
}

function requiresVisualSeats(event) {
  if (['MOVIES', 'SPORTS', 'CONCERT_MUSIC_FESTIVAL', 'COMEDY_STAGE_SHOW'].includes(event.category)) return true;
  return ['CULTURAL_FESTIVAL', 'EXPERIENCE_ATTRACTION'].includes(event.category)
    && event.categoryDetails?.seatingType === 'RESERVED_SEATING';
}

const ticketMultipliers = { GENERAL: 1, VIP: 1.75, PREMIUM: 2.5 };
const paymentMethods = ['demo_card', 'demo_upi', 'demo_netbanking', 'demo_debit_card', 'demo_credit_card'];
const extraDetailFields = [
  'participantDetails', 'sessionSelection', 'visitDate', 'timeSlot',
  'organizationName', 'designation', 'participationMode',
];

function normalizeCheckout(input, event, tickets) {
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const phoneNumber = typeof input.phoneNumber === 'string' ? input.phoneNumber.trim() : '';
  if (fullName.length < 2 || fullName.length > 100) throw new HttpError(400, 'Full name must be between 2 and 100 characters');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'A valid attendee email is required');
  if (!/^\+?[0-9 ()-]{7,30}$/.test(phoneNumber)) throw new HttpError(400, 'A valid attendee phone number is required');

  const ticketType = input.ticketType ?? 'GENERAL';
  if (!Object.hasOwn(ticketMultipliers, ticketType)) throw new HttpError(400, 'Ticket type must be General, VIP, or Premium');
  const paymentMethod = input.paymentMethod ?? 'demo_card';
  if (!paymentMethods.includes(paymentMethod)) throw new HttpError(400, 'Select a supported demo payment method');
  if (input.additionalDetails !== undefined
    && (!input.additionalDetails || typeof input.additionalDetails !== 'object' || Array.isArray(input.additionalDetails))) {
    throw new HttpError(400, 'Event details must be an object');
  }

  const preferredSeating = typeof input.preferredSeating === 'string' ? input.preferredSeating.trim() : '';
  if (preferredSeating.length > 80) throw new HttpError(400, 'Preferred seating is too long');
  const additionalDetails = {};
  for (const [key, value] of Object.entries(input.additionalDetails ?? {})) {
    if (!extraDetailFields.includes(key)) throw new HttpError(400, `Unsupported booking detail: ${key}`);
    if (typeof value !== 'string' || value.trim().length > 500) throw new HttpError(400, `${key} must be text up to 500 characters`);
    additionalDetails[key] = value.trim();
  }

  if (event.category !== 'MOVIES' && tickets > 1 && !additionalDetails.participantDetails) {
    throw new HttpError(400, 'Participant details are required when booking multiple tickets');
  }
  if (event.category === 'EXPERIENCE_ATTRACTION') {
    const visitDate = new Date(additionalDetails.visitDate ?? '');
    if (!additionalDetails.visitDate || Number.isNaN(visitDate.getTime()) || visitDate < new Date(new Date().toDateString())) {
      throw new HttpError(400, 'Choose a valid upcoming visit date');
    }
    if (additionalDetails.visitDate > event.startDateTime.toISOString().slice(0, 10)) {
      throw new HttpError(400, 'Visit date must be on or before the event date');
    }
    if (!additionalDetails.timeSlot) throw new HttpError(400, 'Choose a visit time slot');
  }
  if (event.category === 'ONLINE_HYBRID') {
    const mode = additionalDetails.participationMode;
    if (!['Online', 'Offline'].includes(mode)) throw new HttpError(400, 'Choose online or offline participation');
    if (event.categoryDetails?.mode === 'online' && mode !== 'Online') {
      throw new HttpError(400, 'This event only supports online participation');
    }
  }
  if (Number(event.categoryDetails?.ageLimit ?? 0) > 0 && input.ageConfirmed !== true) {
    throw new HttpError(400, 'Confirm the event age requirement before booking');
  }

  return {
    attendee: { fullName, email, phoneNumber },
    ticketType,
    preferredSeating,
    additionalDetails,
    paymentMethod,
  };
}

export async function bookEvent(userId, eventId, input = {}) {
  validateId(userId, 'User ID');
  validateId(eventId, 'Event ID');
  const tickets = input.tickets;
  validateTicketCount(tickets);

  const session = await mongoose.startSession();
  let booking;

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const eventForLimit = await Event.findById(eventId).session(session);
      if (!eventForLimit) {
        throw new HttpError(404, 'Event not found');
      }
      const checkout = normalizeCheckout(input, eventForLimit, tickets);
      if (tickets > eventForLimit.maxTicketsPerBooking) {
        throw new HttpError(400, `Maximum ${eventForLimit.maxTicketsPerBooking} tickets are allowed per booking`);
      }
      if (eventForLimit.seatsAvailable < tickets) {
        throw new HttpError(409, 'Not enough seats available');
      }
      const isMovie = eventForLimit.category === 'MOVIES';
      const visualSeatsRequired = requiresVisualSeats(eventForLimit);
      const selectedSeats = visualSeatsRequired ? input.selectedSeats : [];
      if (visualSeatsRequired) validateSelectedSeats(selectedSeats, tickets, eventForLimit);
      const couponCode = typeof input.couponCode === 'string' ? input.couponCode.trim().toUpperCase() : '';
      if (couponCode && (!isMovie || couponCode !== 'MOVIE10')) {
        throw new HttpError(400, 'Coupon code is invalid');
      }
      const seatPricing = { REGULAR: 1, PREMIUM: 1.3, RECLINER: 1.8 };
      const seatMap = eventForLimit.categoryDetails?.seatMap ?? [];
      const selectedSeatTypes = selectedSeats.map((seat) => {
        const matchedSeat = seatMap.find((item) => item.seatNumber === seat);
        return isMovie ? (matchedSeat?.seatType ?? 'REGULAR') : 'GENERAL';
      });
      const subtotalBeforeDiscount = isMovie
        ? selectedSeats.reduce((total, _seat, index) => total + eventForLimit.ticketPrice * seatPricing[selectedSeatTypes[index]], 0)
        : eventForLimit.ticketPrice * tickets * ticketMultipliers[input.ticketType ?? 'GENERAL'];
      const subtotal = Math.round(subtotalBeforeDiscount * 100) / 100;
      const convenienceFee = isMovie ? tickets * 30 : 0;
      const gst = isMovie ? Math.round(subtotal * 0.18 * 100) / 100 : 0;
      const discount = isMovie && couponCode === 'MOVIE10' ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
      const totalPrice = Math.round((subtotal + convenienceFee + gst - discount) * 100) / 100;
      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          date: { $gt: now },
          seatsAvailable: { $gte: tickets },
          ...(visualSeatsRequired ? { reservedSeats: { $nin: selectedSeats } } : {}),
        },
        {
          $inc: { seatsAvailable: -tickets },
          ...(visualSeatsRequired ? { $addToSet: { reservedSeats: { $each: selectedSeats } } } : {}),
        },
        { returnDocument: 'after', session },
      );

      if (!event) {
        const currentEvent = await Event.findById(eventId).session(session);
        if (!currentEvent) {
          throw new HttpError(404, 'Event not found');
        }
        if (currentEvent.date <= now) {
          throw new HttpError(400, 'Past or started events cannot be booked');
        }
        if (visualSeatsRequired && (currentEvent.reservedSeats ?? []).some((seat) => selectedSeats.includes(seat))) {
          throw new HttpError(409, 'One or more selected seats are no longer available');
        }
        throw new HttpError(409, 'Not enough seats available');
      }

      const unitPrice = Math.round((event.ticketPrice * ticketMultipliers[checkout.ticketType] + Number.EPSILON) * 100) / 100;
      if (!Number.isFinite(totalPrice)) {
        throw new HttpError(400, 'Booking total is outside the supported price range');
      }

      const reference = bookingReference();
      const [createdBooking] = await Booking.create(
        [{
          user: userId,
          event: event._id,
          tickets,
          selectedSeats,
          selectedSeatTypes,
          couponCode,
          priceBreakdown: { subtotal, convenienceFee, gst, discount },
          attendee: checkout.attendee,
          ticketType: checkout.ticketType,
          preferredSeating: checkout.preferredSeating,
          additionalDetails: checkout.additionalDetails,
          ageConfirmed: input.ageConfirmed === true,
          paymentMethod: checkout.paymentMethod,
          paymentStatus: 'succeeded',
          qrPayload: `EVENT-TICKET:${reference}`,
          unitPrice,
          totalPrice,
          bookingReference: reference,
          bookedAt: now,
          status: 'confirmed',
          eventSnapshot: {
            eventCode: event.eventCode,
            name: event.name,
            venue: event.venue,
            city: event.city,
            screen: event.screen,
            category: event.category,
            date: event.date,
            ticketPrice: event.ticketPrice,
            categoryDetails: event.categoryDetails,
            ...(event.category === 'ONLINE_HYBRID' && event.categoryDetails?.meetingLink
              ? { meetingLink: event.categoryDetails.meetingLink }
              : {}),
          },
        }],
        { session },
      );
      booking = createdBooking;
    });

    return booking;
  } finally {
    await session.endSession();
  }
}

export async function listUserBookings(userId) {
  validateId(userId, 'User ID');
  const bookings = await Booking.find({ user: userId })
    .populate('event', 'eventCode name venue city category categoryDetails date startDateTime endDateTime ticketPrice screen')
    .sort({ bookedAt: -1 });
  return bookings.map((booking) => ({
    ...booking.toObject(),
    canCancel: booking.status === 'confirmed' && new Date(booking.eventSnapshot.date) > new Date(),
  }));
}

export async function cancelBooking(userId, bookingId) {
  validateId(userId, 'User ID');
  validateId(bookingId, 'Booking ID');

  const session = await mongoose.startSession();
  let cancelledBooking;

  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) {
        throw new HttpError(404, 'Booking not found');
      }
      if (booking.user.toString() !== userId) {
        throw new HttpError(403, 'Only the booking owner can cancel it');
      }
      if (booking.status === 'cancelled') {
        throw new HttpError(409, 'Booking has already been cancelled');
      }

      const event = await Event.findById(booking.event).session(session);
      if (!event) {
        throw new HttpError(404, 'Event not found');
      }

      const now = new Date();
      if (event.date <= now) {
        throw new HttpError(409, 'A booking cannot be cancelled after the event has started');
      }

      const updatedBooking = await Booking.findOneAndUpdate(
        { _id: bookingId, user: userId, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelledAt: now, paymentStatus: 'refunded' } },
        { returnDocument: 'after', session },
      );
      if (!updatedBooking) {
        throw new HttpError(409, 'Booking has already been cancelled');
      }

      const seatUpdate = await Event.updateOne(
        {
          _id: event._id,
          $expr: { $lte: [{ $add: ['$seatsAvailable', booking.tickets] }, '$totalSeats'] },
        },
        { $inc: { seatsAvailable: booking.tickets }, $pull: { reservedSeats: { $in: booking.selectedSeats ?? [] } } },
        { session },
      );
      if (seatUpdate.matchedCount !== 1) {
        throw new HttpError(409, 'Ticket inventory cannot be restored without exceeding event capacity');
      }

      cancelledBooking = updatedBooking;
    });

    return cancelledBooking;
  } finally {
    await session.endSession();
  }
}
