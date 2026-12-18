import mongoose from 'mongoose';
import { env } from '../config/env';
import { runMigrations } from '../services/migrations';

/** npm run migrate: applies pending data migrations and prints what changed. */
(async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 15_000 });
  console.log(await runMigrations());
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
