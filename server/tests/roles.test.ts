import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AdminActivityLog, User } from '../src/models';
import { migrateRoles, runMigrations } from '../src/services/migrations';
import { api, auth, createStaff, P, registerDonor, resetDb, startDb, stopDb } from './helpers';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('role migration (DONOR becomes USER)', () => {
  it('upgrades old accounts, keeps their data, and is safe to run again', async () => {
    const donor = await registerDonor();
    // simulate a record written before the rename
    await User.collection.updateOne({ email: donor.email }, { $set: { role: 'DONOR' } });
    const admin = await createStaff('ADMIN');

    expect((await migrateRoles()).rolesMigrated).toBe(1);
    const after = await User.findOne({ email: donor.email });
    expect(after!.role).toBe('USER');
    expect(after!.fullName).toBeTruthy();
    expect((await User.findOne({ email: admin.email }))!.role).toBe('ADMIN');
    expect((await runMigrations()).rolesMigrated).toBe(0);

    // the migrated account still has its donor dashboard data
    const me = await api().get(`${P}/auth/me`).set(auth(donor));
    expect(me.body.data.user.role).toBe('USER');
    expect(me.body.data.profile).toBeTruthy();
  });
});

describe('volunteer and verifier roles', () => {
  it('lets an admin assign roles to members, with an audit trail, and keeps them out of the admin panel', async () => {
    const member = await registerDonor();
    const admin = await createStaff('ADMIN');

    const res = await api().patch(`${P}/admin/members/${member.id}/role`).set(auth(admin)).send({ role: 'VOLUNTEER' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('VOLUNTEER');
    expect((await api().get(`${P}/auth/me`).set(auth(member))).body.data.user.role).toBe('VOLUNTEER');

    // still a member: donor dashboard works, admin panel does not
    expect((await api().get(`${P}/donors/profile`).set(auth(member))).status).toBe(200);
    expect((await api().get(`${P}/admin/dashboard`).set(auth(member))).status).toBe(403);

    const log = await AdminActivityLog.findOne({ action: 'MEMBER_ROLE_CHANGED' });
    expect(log?.meta).toMatchObject({ from: 'USER', to: 'VOLUNTEER' });
  });

  it('cannot be used to create administrators, and members cannot assign roles', async () => {
    const member = await registerDonor();
    const other = await registerDonor();
    const admin = await createStaff('ADMIN');
    expect((await api().patch(`${P}/admin/members/${member.id}/role`).set(auth(admin)).send({ role: 'ADMIN' })).status).toBe(400);
    expect((await api().patch(`${P}/admin/members/${other.id}/role`).set(auth(member)).send({ role: 'VERIFIER' })).status).toBe(403);
    expect((await api().patch(`${P}/admin/members/${admin.id}/role`).set(auth(admin)).send({ role: 'USER' })).status).toBe(404);
  });

  it('lists members for any admin, but administrators only for a super admin', async () => {
    await registerDonor();
    const admin = await createStaff('ADMIN');
    const sup = await createStaff('SUPER_ADMIN');
    const asAdmin = await api().get(`${P}/admin/users`).set(auth(admin));
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data.every((u: any) => ['USER', 'VOLUNTEER', 'VERIFIER'].includes(u.role))).toBe(true);
    expect((await api().get(`${P}/admin/users?role=ADMIN`).set(auth(admin))).status).toBe(403);
    const asSuper = await api().get(`${P}/admin/users`).set(auth(sup));
    expect(asSuper.body.data.some((u: any) => u.role === 'ADMIN')).toBe(true);
  });
});
