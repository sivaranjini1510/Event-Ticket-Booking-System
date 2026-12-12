import mongoose from 'mongoose';
import { loadEnvironment } from '../loadEnvironment.js';
import { connectDatabase } from '../database.js';
import { seedAdminAccount } from '../services/adminService.js';

loadEnvironment();

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured in the repository .env file');
}

try {
  await connectDatabase();
  const admin = await seedAdminAccount(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  console.log(`Admin account ready: ${admin.email}`);
} catch (error) {
  console.error(`Unable to seed admin account: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
