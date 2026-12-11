import mongoose from 'mongoose';
import { loadEnvironment } from '../loadEnvironment.js';
import { connectDatabase } from '../database.js';
import { promoteRegisteredUser } from '../services/adminService.js';

const email = process.argv[2]?.trim().toLowerCase();

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Provide the email address of an already registered user');
}

loadEnvironment();

try {
  await connectDatabase();
  const user = await promoteRegisteredUser(email);

  console.log(`Admin role granted to ${user.email}`);
} catch (error) {
  console.error(`Unable to grant admin role: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
