import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { User } from '../models';
import { logger } from '../utils/logger';

/** Creates the first super admin from SEED_SUPER_ADMIN_* when none exists yet. Safe to run any number of times. */
export async function ensureSuperAdmin(): Promise<'exists' | 'created' | 'skipped'> {
  if (await User.exists({ role: 'SUPER_ADMIN' })) return 'exists';
  const { SEED_SUPER_ADMIN_EMAIL: e, SEED_SUPER_ADMIN_PASSWORD: p } = env;
  if (!e || !p || e.startsWith('YOUR_') || p.startsWith('YOUR_')) {
    logger.warn('No SUPER_ADMIN exists. Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD to create one.');
    return 'skipped';
  }
  await User.create({ fullName: 'Super Admin', email: e.toLowerCase(), role: 'SUPER_ADMIN', emailVerified: true, passwordHash: await bcrypt.hash(p, 12) });
  logger.info('Seeded initial SUPER_ADMIN. Change the password after first login.');
  return 'created';
}
