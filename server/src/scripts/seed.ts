import mongoose from 'mongoose';
import { env } from '../config/env';
import { runMigrations } from '../services/migrations';
import { ensureSuperAdmin } from '../services/seed';

/**
 * npm run seed: prepares an empty (or existing) database. Creates the indexes, applies data migrations and creates the
 * first super admin from SEED_SUPER_ADMIN_EMAIL / SEED_SUPER_ADMIN_PASSWORD. Safe to repeat. It prints no secrets.
 * (Demo accounts for trying every role are separate: npm run seed:demo.)
 */
(async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 15_000 });
  await mongoose.syncIndexes();
  const migrated = await runMigrations();
  const admin = await ensureSuperAdmin();
  console.log('Database ready.', { database: mongoose.connection.name, indexes: 'synced', migrated, superAdmin: admin });
  await mongoose.disconnect();
})().catch((e) => { console.error('Seed failed:', String(e.message).replace(/mongodb(\+srv)?:\/\/\S+/g, '[database link hidden]')); process.exit(1); });
