import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './database.js';

const port = Number(process.env.PORT || 5000);
const jwtSecret = process.env.JWT_SECRET;

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be a valid TCP port number');
}

if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters');
}

await connectDatabase();

app.listen(port, () => {
  console.log(`API server listening on port ${port}`);
});
