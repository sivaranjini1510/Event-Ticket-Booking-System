import mongoose from 'mongoose';

const genres = ['Action', 'Comedy', 'Romance', 'Thriller', 'Horror', 'Drama'];
const formats = ['2D', '3D', 'IMAX', '4DX'];
const certifications = ['U', 'U/A', 'A'];
const statuses = ['Upcoming', 'Now Showing', 'Completed'];

const movieSchema = new mongoose.Schema({
  movieId: { type: String, required: true, trim: true, uppercase: true, maxlength: 40, unique: true },
  movieName: { type: String, required: true, trim: true, maxlength: 120 },
  genre: { type: String, required: true, enum: genres },
  story: { type: String, required: true, trim: true, maxlength: 2000 },
  posterUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  releaseDate: { type: Date, required: true },
  language: { type: String, required: true, trim: true, maxlength: 80 },
  format: { type: String, required: true, enum: formats },
  certification: { type: String, required: true, enum: certifications },
  durationMinutes: { type: Number, required: true, min: 1 },
  directorName: { type: String, required: true, trim: true, maxlength: 120 },
  cast: { type: [String], required: true, validate: (cast) => cast.length > 0 },
  trailerUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  status: { type: String, required: true, enum: statuses },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

export { genres as movieGenres, formats as movieFormats, certifications as movieCertifications, statuses as movieStatuses };
export default mongoose.model('Movie', movieSchema);
