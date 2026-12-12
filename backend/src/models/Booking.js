import mongoose from 'mongoose';

const eventSnapshotSchema = new mongoose.Schema(
  {
    eventCode: { type: String, required: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    category: { type: String, required: true },
    date: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    meetingLink: { type: String, trim: true, maxlength: 2048 },
  },
  { _id: false },
);

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Ticket count must be a whole number',
      },
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      match: /^BK-[A-Z0-9]{6}$/,
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      required: true,
      default: 'confirmed',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    eventSnapshot: {
      type: eventSnapshotSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returned) {
        if (returned.status !== 'confirmed' && returned.eventSnapshot) {
          delete returned.eventSnapshot.meetingLink;
        }
        return returned;
      },
    },
  },
);

bookingSchema.index({ user: 1, bookedAt: -1 });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
