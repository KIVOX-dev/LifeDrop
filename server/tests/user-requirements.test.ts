import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BloodRequirement, Notification, RequirementNotification, User } from '../src/models';
import { api, auth, createStaff, P, registerDonor, resetDb, startDb, stopDb } from './helpers';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const body = (over: Record<string, unknown> = {}) => ({
  title: 'O+ red cells needed for surgery',
  requirementType: 'RED_CELLS',
  bloodGroup: 'O+',
  unitsRequired: 2,
  hospitalName: 'City General Hospital',
  address: '12 Hospital Road',
  city: 'Coimbatore',
  state: 'Tamil Nadu',
  country: 'India',
  contactPerson: 'Dr Rao',
  contactPhone: '+919876543210',
  description: 'Scheduled surgery on Friday morning.',
  urgency: 'HIGH',
  lastDateToRespond: new Date(Date.now() + 3 * 86400000).toISOString(),
  patientName: 'Ravi Kumar',
  patientAge: 54,
  doctorRecommendation: 'Fresh units preferred',
  ...over,
});

const submit = (s: any, over: Record<string, unknown> = {}) => api().post(`${P}/requirements/request`).set(auth(s)).send(body(over));

describe('members requesting blood', () => {
  it('holds a member request for review: private, not public, and no donor is contacted', async () => {
    const donor = await registerDonor({ bloodGroup: 'O+' }); // would match
    const asker = await registerDonor();
    const res = await submit(asker);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'PENDING_REVIEW', requirementType: 'RED_CELLS', bloodGroup: 'O+' });
    expect(res.body.data.patient.name).toBe('Ravi Kumar');

    const id = res.body.data._id;
    expect((await api().get(`${P}/requirements`)).body.data).toHaveLength(0);
    expect((await api().get(`${P}/requirements/${id}`)).status).toBe(404);
    expect((await api().get(`${P}/requirements/${id}`).set(auth(donor))).status).toBe(404);
    expect(await RequirementNotification.countDocuments({ requirement: id })).toBe(0);
    expect(await Notification.countDocuments({ user: donor.id, type: 'NEW_REQUIREMENT' })).toBe(0);

    const mine = await api().get(`${P}/requirements/mine`).set(auth(asker));
    expect(mine.body.data.map((r: any) => r._id)).toEqual([id]);
    expect((await api().get(`${P}/requirements/${id}`).set(auth(asker))).body.data.patient.name).toBe('Ravi Kumar');
  });

  it('checks what was submitted', async () => {
    const asker = await registerDonor();
    expect((await api().post(`${P}/requirements/request`).send(body())).status).toBe(401);
    expect((await submit(asker, { lastDateToRespond: new Date(Date.now() - 86400000).toISOString() })).status).toBe(400);
    expect((await submit(asker, { bloodGroup: 'ALL' })).status).toBe(400);
    expect((await submit(asker, { requirementType: 'SALIVA' })).status).toBe(400);
    expect((await submit(asker, { unitsRequired: 0 })).status).toBe(400);
    expect((await submit(asker, { status: 'PUBLISHED' })).body.data.status).toBe('PENDING_REVIEW'); // cannot choose its own status
    const admin = await createStaff('ADMIN');
    expect((await api().post(`${P}/requirements/request`).set(auth(admin)).send(body())).status).toBe(403);
  });

  it('lets an administrator approve it: it goes live, matching donors are told, and the requester hears back', async () => {
    const donor = await registerDonor({ bloodGroup: 'O+' });
    const other = await registerDonor({ bloodGroup: 'A-' });
    const asker = await registerDonor();
    const admin = await createStaff('ADMIN');
    const id = (await submit(asker)).body.data._id;

    const ok = await api().post(`${P}/requirements/${id}/approve`).set(auth(admin));
    expect(ok.status).toBe(200);
    expect(ok.body.data.requirement).toMatchObject({ status: 'PUBLISHED' });
    expect(await RequirementNotification.countDocuments({ requirement: id, donor: donor.id })).toBe(1);
    expect(await RequirementNotification.countDocuments({ requirement: id, donor: other.id })).toBe(0);
    expect((await Notification.findOne({ user: asker.id, type: 'REQUIREMENT_UPDATE' }))?.title).toMatch(/approved/i);
    expect((await api().get(`${P}/requirements`)).body.data).toHaveLength(1);

    // approving twice never contacts donors twice
    expect((await api().post(`${P}/requirements/${id}/approve`).set(auth(admin))).status).toBe(409);
    expect(await RequirementNotification.countDocuments({ requirement: id })).toBe(1);
    expect(await RequirementNotification.countDocuments({ requirement: id, donor: asker.id })).toBe(0); // the requester is not alerted about their own request
    expect((await api().post(`${P}/requirements/${id}/approve`).set(auth(asker))).status).toBe(403);
  });

  it('keeps patient details away from donors and the public, even once live', async () => {
    const donor = await registerDonor({ bloodGroup: 'O+' });
    const asker = await registerDonor();
    const admin = await createStaff('ADMIN');
    const id = (await submit(asker)).body.data._id;
    await api().post(`${P}/requirements/${id}/approve`).set(auth(admin));

    for (const viewer of [undefined, donor]) {
      const req = api().get(`${P}/requirements/${id}`);
      const res = await (viewer ? req.set(auth(viewer)) : req);
      expect(res.status).toBe(200);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('Ravi Kumar');
      expect(text).not.toContain('Fresh units preferred');
      expect(res.body.data.patient).toBeUndefined();
    }
    const list = JSON.stringify((await api().get(`${P}/requirements`).set(auth(donor))).body);
    expect(list).not.toContain('Ravi Kumar');
    expect((await api().get(`${P}/requirements/${id}`).set(auth(admin))).body.data.patient.name).toBe('Ravi Kumar');
  });

  it('can be rejected with a reason that the requester sees', async () => {
    const asker = await registerDonor();
    const admin = await createStaff('ADMIN');
    const id = (await submit(asker)).body.data._id;
    expect((await api().post(`${P}/requirements/${id}/reject`).set(auth(admin)).send({ reason: 'no' })).status).toBe(400);
    const res = await api().post(`${P}/requirements/${id}/reject`).set(auth(admin)).send({ reason: 'Could not verify the hospital' });
    expect(res.body.data).toMatchObject({ status: 'REJECTED', rejectionReason: 'Could not verify the hospital' });
    expect((await Notification.findOne({ user: asker.id, type: 'REQUIREMENT_UPDATE' }))?.message).toContain('Could not verify the hospital');
    expect((await api().post(`${P}/requirements/${id}/approve`).set(auth(admin))).status).toBe(409);
    expect((await api().get(`${P}/requirements`)).body.data).toHaveLength(0);
  });

  it('goes live straight away for a volunteer, and only the owner can cancel', async () => {
    const donor = await registerDonor({ bloodGroup: 'O+' });
    const vol = await registerDonor();
    await User.updateOne({ _id: vol.id }, { role: 'VOLUNTEER' });
    const res = await submit(vol);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PUBLISHED');
    const id = res.body.data._id;
    expect(await RequirementNotification.countDocuments({ requirement: id, donor: donor.id })).toBe(1);

    expect((await api().post(`${P}/requirements/${id}/cancel`).set(auth(donor))).status).toBe(404);
    const cancelled = await api().post(`${P}/requirements/${id}/cancel`).set(auth(vol));
    expect(cancelled.body.data.status).toBe('CANCELLED');
    expect((await api().get(`${P}/requirements`)).body.data).toHaveLength(0);
    expect((await api().post(`${P}/requirements/${id}/cancel`).set(auth(vol))).status).toBe(404);
  });

  it('lets a requester withdraw a request that is still waiting', async () => {
    const asker = await registerDonor();
    const admin = await createStaff('ADMIN');
    const id = (await submit(asker)).body.data._id;
    expect((await api().post(`${P}/requirements/${id}/cancel`).set(auth(asker))).body.data.status).toBe('CANCELLED');
    expect((await api().post(`${P}/requirements/${id}/approve`).set(auth(admin))).status).toBe(409);
    expect((await BloodRequirement.findById(id))!.status).toBe('CANCELLED');
  });
});
