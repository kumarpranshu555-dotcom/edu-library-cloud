import mongoose from 'mongoose';
import { env } from '../config/env';
import { seedDatabaseRecords } from '../utils/autoSeed';

async function runSeedCli() {
  if (!env.mongodbUri) {
    console.error('Error: Set MONGODB_URI in your .env file before running the seed script.');
    process.exit(1);
  }

  if (!env.hasSeedSuperAdminConfig) {
    console.error(
      'Error: Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD (min 8 chars) in .env before seeding.'
    );
    process.exit(1);
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log('[Seed] Connected to MongoDB Atlas.');

  const summary = await seedDatabaseRecords();
  console.log(
    `[Seed] Completed cleanly (tenants: ${summary.tenantsSeeded}, books: ${summary.booksSeeded}, events: ${summary.eventsSeeded}, superAdmin: ${summary.superAdminAction}).`
  );

  await mongoose.disconnect();
}

runSeedCli().catch((error) => {
  console.error(
    '[Seed] Failed:',
    error instanceof Error ? error.message : 'Unable to connect to MongoDB Atlas.'
  );
  process.exit(1);
});
