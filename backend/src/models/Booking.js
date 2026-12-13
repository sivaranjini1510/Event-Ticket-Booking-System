import mongoose from 'mongoose';

const eventSnapshotSchema = new mongoose.Schema(
  {
    eventCode: { type: String, required: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    city: { type: String, default: '' },
    screen: { type: String, default: '' },
    category: { type: String, required: true },
    date: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    categoryDetails: { type: mongoose.Schema.Types.Mixed, default: {} },
    meetingLink: { type: String, trim: true, maxlength: 2048 },
  },
  { _id: false },
);

const attendeeSchema = new mongoose.Schema({
  fullName: { type: String, trim: true, maxlength: 100 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  phoneNumber: { type: String, trim: true, maxlength: 30 },
}, { _id: false });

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
    selectedSeats: { type: [String], default: [] },
    selectedSeatTypes: { type: [String], default: [] },
    couponCode: { type: String, trim: true, uppercase: true, maxlength: 30, default: '' },
    priceBreakdown: {
      subtotal: { type: Number, min: 0 },
      convenienceFee: { type: Number, min: 0 },
      gst: { type: Number, min: 0 },
      discount: { type: Number, min: 0 },
    },
    attendee: { type: attendeeSchema, default: () => ({}) },
    ticketType: { type: String, enum: ['GENERAL', 'VIP', 'PREMIUM'], default: 'GENERAL' },
    preferredSeating: { type: String, trim: true, maxlength: 80, default: '' },
    additionalDetails: { type: mongoose.Schema.Types.Mixed, default: {} },
    ageConfirmed: { type: Boolean, default: false },
    paymentMethod: { type: String, enum: ['demo_card', 'demo_upi', 'demo_netbanking', 'demo_debit_card', 'demo_credit_card'], default: 'demo_card' },
    paymentStatus: { type: String, enum: ['succeeded', 'refunded'], default: 'succeeded' },
    qrPayload: { type: String, trim: true },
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
