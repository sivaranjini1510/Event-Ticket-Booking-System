import app from './app.js';
import { getJwtSecret } from './config/jwt.js';
import { connectDatabase } from './database.js';
import { loadEnvironment } from './loadEnvironment.js';

loadEnvironment();
const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be a valid TCP port number');
}

getJwtSecret();

await connectDatabase();

app.listen(port, () => {
  console.log(`API server listening on port ${port}`);
});
