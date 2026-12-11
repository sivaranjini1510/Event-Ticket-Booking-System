import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import HttpError from '../errors/HttpError.js';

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

export async function bookEvent(userId, eventId, tickets) {
  validateId(userId, 'User ID');
  validateId(eventId, 'Event ID');
  validateTicketCount(tickets);

  const session = await mongoose.startSession();
  let booking;

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          date: { $gt: now },
          seatsAvailable: { $gte: tickets },
        },
        { $inc: { seatsAvailable: -tickets } },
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
        throw new HttpError(409, 'Not enough seats available');
      }

      const totalPrice = Math.round((event.ticketPrice * tickets + Number.EPSILON) * 100) / 100;
      if (!Number.isFinite(totalPrice)) {
        throw new HttpError(400, 'Booking total is outside the supported price range');
      }

      const [createdBooking] = await Booking.create(
        [{
          user: userId,
          event: event._id,
          tickets,
          totalPrice,
          bookedAt: now,
          status: 'confirmed',
          eventSnapshot: {
            eventCode: event.eventCode,
            name: event.name,
            venue: event.venue,
            category: event.category,
            date: event.date,
            ticketPrice: event.ticketPrice,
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
  return Booking.find({ user: userId })
    .populate('event', 'eventCode name venue category date ticketPrice')
    .sort({ bookedAt: -1 });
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
        { $set: { status: 'cancelled', cancelledAt: now } },
        { returnDocument: 'after', session },
      );
      if (!updatedBooking) {
        throw new HttpError(409, 'Booking has already been cancelled');
      }

      const seatUpdate = await Event.updateOne(
        { _id: event._id },
        { $inc: { seatsAvailable: booking.tickets } },
        { session },
      );
      if (seatUpdate.matchedCount !== 1) {
        throw new HttpError(404, 'Event not found');
      }

      cancelledBooking = updatedBooking;
    });

    return cancelledBooking;
  } finally {
    await session.endSession();
  }
}
