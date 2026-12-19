import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DonorProfile, RequirementNotification, User } from '../src/models';
import { api, auth, createStaff, donorBody, P, PASSWORD, resetDb, startDb, stopDb, uploadCertificate } from './helpers';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const accountOnly = (over: Record<string, unknown> = {}) => {
  const { fullName, email } = donorBody();
  return { fullName, email, password: PASSWORD, acceptPrivacy: true, acceptTerms: true, ...over };
};
const profileBody = (over: Record<string, unknown> = {}) => {
  const { phone, dateOfBirth, gender, bloodGroup, city, state, country, address } = donorBody();
  return { phone, dateOfBirth, gender, bloodGroup, city, state, country, address, ...over };
};
const signUp = async (over: Record<string, unknown> = {}) => {
  const body = accountOnly(over);
  const res = await api().post(`${P}/auth/register`).send(body);
  return { res, body, s: { token: res.body.data?.accessToken, id: res.body.data?.user?._id, email: body.email, cookie: [] as string[] } };
};

describe('sign-up in two steps', () => {
  it('creates just the account first, with no profile yet and the consent recorded', async () => {
    const { res, body } = await signUp();
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.profile).toBeNull();
    const user = await User.findOne({ email: body.email });
    expect(user!.consent?.privacyAcceptedAt).toBeTruthy();
    expect(user!.consent?.termsAcceptedAt).toBeTruthy();
    expect(await DonorProfile.countDocuments({ user: user!._id })).toBe(0);
  });

  it('still accepts the old all-in-one sign-up, but never half a profile', async () => {
    const full = await api().post(`${P}/auth/register`).send(donorBody());
    expect(full.status).toBe(201);
    expect(full.body.data.profile.bloodGroup).toBe('O+');
    const half = await api().post(`${P}/auth/register`).send(accountOnly({ bloodGroup: 'O+', city: 'Pune' }));
    expect(half.status).toBe(400);
    expect(await User.countDocuments({})).toBe(1);
  });

  it('then creates the profile from the set-up form, copying the consent, once only', async () => {
    const { s, body } = await signUp();
    const res = await api().post(`${P}/donors/profile`).set(auth(s as any)).send(profileBody({ bloodGroup: 'B+', emergencyContact: { name: 'Mum', phone: '+919812345678' } }));
    expect(res.status).toBe(201);
    expect(res.body.data.profile).toMatchObject({ bloodGroup: 'B+', isAvailable: true, preferences: { requirementAlerts: true } });
    const profile = await DonorProfile.findOne({ user: s.id });
    expect(profile!.consent?.privacyAcceptedAt).toBeTruthy();
    expect(profile!.emergencyContact?.name).toBe('Mum');
    expect((await api().get(`${P}/auth/me`).set(auth(s as any))).body.data.profile.bloodGroup).toBe('B+');
    // a second try is refused and changes nothing
    const again = await api().post(`${P}/donors/profile`).set(auth(s as any)).send(profileBody({ bloodGroup: 'A-' }));
    expect(again.status).toBe(409);
    expect((await DonorProfile.findOne({ user: s.id }))!.bloodGroup).toBe('B+');
    void body;
  });

  it('checks the set-up form: required fields, adult age, and who may use it', async () => {
    const { s } = await signUp();
    const post = (b: Record<string, unknown>) => api().post(`${P}/donors/profile`).set(auth(s as any)).send(b);
    expect((await post({})).status).toBe(400);
    expect((await post(profileBody({ dateOfBirth: new Date(Date.now() - 5 * 365 * 86400000).toISOString().slice(0, 10) }))).status).toBe(400);
    expect((await post(profileBody({ bloodGroup: 'Z+' }))).status).toBe(400);
    expect((await api().post(`${P}/donors/profile`).send(profileBody())).status).toBe(401);
    expect((await api().post(`${P}/donors/profile`).set(auth(await createStaff('ADMIN'))).send(profileBody())).status).toBe(403);
    expect(await DonorProfile.countDocuments({})).toBe(0);
  });

  it('keeps someone without a profile out of donor features until it is done', async () => {
    const donor = await signUp();
    expect((await api().get(`${P}/donors/profile`).set(auth(donor.s as any))).status).toBe(404);
    const up = await uploadCertificate(donor.s as any);
    expect(up.status).toBe(409);
    expect(up.body.error.code).toBe('PROFILE_REQUIRED');
    // and they are never alerted about requirements, because there is no blood group to match
    const admin = await createStaff('ADMIN');
    const r = await api().post(`${P}/requirements/create`).set(auth(admin)).send({ title: 'O+ needed', bloodGroup: 'O+', hospitalName: 'H', address: 'A road', city: 'Pune', state: 'MH', country: 'India', unitsRequired: 1, contactPerson: 'Dr', contactPhone: '+919876543210', description: 'Need blood urgently.', urgency: 'HIGH', lastDateToRespond: new Date(Date.now() + 86400000).toISOString() });
    await api().post(`${P}/requirements/${r.body.data._id}/publish`).set(auth(admin));
    expect(await RequirementNotification.countDocuments({ donor: donor.s.id })).toBe(0);
  });
});
