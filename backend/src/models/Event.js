import mongoose from 'mongoose';
import { categoryValues } from '../events/categories.js';

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 1,
      maxlength: 40,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: '',
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      required: true,
      enum: categoryValues,
      uppercase: true,
      trim: true,
    },
    categoryDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    movieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', default: null, index: true },
    screen: { type: String, trim: true, maxlength: 80, default: '' },
    date: {
      type: Date,
      required: true,
    },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, default: null },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Total seats must be a whole number',
      },
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Seats available must be a whole number',
      },
    },
    reservedSeats: { type: [String], default: [] },
    maxTicketsPerBooking: {
      type: Number,
      min: 1,
      default: 10,
      validate: { validator: Number.isInteger, message: 'Ticket limit must be a whole number' },
    },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returned) {
        if (returned.categoryDetails?.meetingLink) delete returned.categoryDetails.meetingLink;
        return returned;
      },
    },
  },
);

eventSchema.index({ startDateTime: 1 });
eventSchema.index({ ticketPrice: 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ name: 'text' });

eventSchema.pre('validate', function setDefaultTotalSeats() {
  if (!this.startDateTime && this.date) this.startDateTime = this.date;
  if (this.startDateTime) this.date = this.startDateTime;
  if (this.endDateTime && this.startDateTime && this.endDateTime < this.startDateTime) {
    this.invalidate('endDateTime', 'End date and time must be on or after the start date and time');
  }
  if (!Number.isInteger(this.totalSeats) && Number.isInteger(this.seatsAvailable)) {
    this.totalSeats = this.seatsAvailable;
  }
});

const Event = mongoose.model('Event', eventSchema);

export default Event;
