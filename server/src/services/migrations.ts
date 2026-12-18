import { User } from '../models';
import { logger } from '../utils/logger';

/**
 * Safe, idempotent data migrations. Each one only touches records that still need it, so running it
 * again (or on every start-up) changes nothing. It never deletes anything.
 */
export async function migrateRoles() {
  // Phase 2: the old DONOR role became the general USER role.
  const r = await User.collection.updateMany({ role: 'DONOR' }, { $set: { role: 'USER' } });
  if (r.modifiedCount) logger.info({ migrated: r.modifiedCount }, 'migrated DONOR accounts to USER');
  return { rolesMigrated: r.modifiedCount };
}

export async function runMigrations() {
  return { ...(await migrateRoles()) };
}
