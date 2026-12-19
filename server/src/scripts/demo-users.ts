import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { DonorProfile, RefreshToken, User } from '../models';
import { Role } from '../utils/common';

/**
 * Demo accounts, one for every role.
 *   npm run seed:demo                 create (or reset) two ordinary donor accounts
 *   npm run seed:demo -- --staff      also create a volunteer, a verifier and an admin (never a super admin)
 *   npm run seed:demo -- --all-roles  everything, including a super admin (local testing only)
 *   npm run seed:demo -- --remove     delete every demo account again
 *
 * The default is donors only, because a live site must never have an administrator with a published password.
 * They use a shared, public password, so this refuses to run in production. Their addresses end in .test (a reserved
 * name that never receives mail) and every email preference is off, so they can never send or receive real email.
 */
export const DEMO_PASSWORD = 'Demo@12345';
const DOMAIN = '@demo.dhaanam.test';

const demo: { role: Role; name: string; local: string; group?: string }[] = [
  { role: 'SUPER_ADMIN', name: 'Demo Super Admin', local: 'superadmin' },
  { role: 'ADMIN', name: 'Demo Admin', local: 'admin' },
  { role: 'VOLUNTEER', name: 'Demo Volunteer', local: 'volunteer', group: 'B+' },
  { role: 'VERIFIER', name: 'Demo Verifier', local: 'verifier', group: 'A+' },
  { role: 'USER', name: 'Demo Donor', local: 'user', group: 'O+' },
  { role: 'USER', name: 'Demo Donor Two', local: 'user2', group: 'AB-' },
];

async function main() {
  const everyRole = process.argv.includes('--all-roles');
  const staff = process.argv.includes('--staff');
  const chosen = everyRole || process.argv.includes('--remove') ? demo : demo.filter((d) => d.role === 'USER' || (staff && d.role !== 'SUPER_ADMIN'));
  if (env.isProd && !process.argv.includes('--i-know-this-is-production')) {
    throw new Error('Refusing to create demo accounts with a public password in production.');
  }
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 15_000 });
  const emails = demo.map((d) => `${d.local}${DOMAIN}`);

  if (process.argv.includes('--remove')) {
    const users = await User.find({ email: { $in: emails } }).select('_id');
    const ids = users.map((u) => u._id);
    await Promise.all([DonorProfile.deleteMany({ user: { $in: ids } }), RefreshToken.deleteMany({ user: { $in: ids } }), User.deleteMany({ _id: { $in: ids } })]);
    console.log(`Removed ${ids.length} demo accounts.`);
  } else {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const now = new Date();
    for (const d of chosen) {
      const email = `${d.local}${DOMAIN}`;
      const user = await User.findOneAndUpdate(
        { email },
        { $set: { fullName: d.name, role: d.role, passwordHash, emailVerified: true, isActive: true, deletedAt: null }, $setOnInsert: { email } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
      if (d.group) {
        await DonorProfile.findOneAndUpdate(
          { user: user!._id },
          {
            $set: { bloodGroup: d.group, isAvailable: true, preferences: { nonEssentialEmails: false, requirementAlerts: false, reminderEmails: false } },
            $setOnInsert: {
              user: user!._id, phone: '+919876543210', dateOfBirth: new Date('1995-05-20'), gender: 'PREFER_NOT_TO_SAY', city: 'Coimbatore', state: 'Tamil Nadu', country: 'India',
              address: '1 Demo Street, Coimbatore', consent: { privacyAcceptedAt: now, termsAcceptedAt: now, version: '1.0' },
            },
          },
          { upsert: true },
        );
      }
    }
    console.log(`Demo accounts ready (password for all: ${DEMO_PASSWORD}):`);
    for (const d of chosen) console.log(`  ${d.role.padEnd(12)} ${d.local}${DOMAIN}`);
  }
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
