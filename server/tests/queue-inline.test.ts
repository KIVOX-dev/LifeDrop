import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailLog } from '../src/models';
import { queueEmail } from '../src/services/email.service';
import { resetDb, startDb, stopDb } from './helpers';

// The global test setup replaces the queue with a recorder; here the real one runs, end to end.
vi.unmock('../src/services/queue');
import * as real from '../src/services/queue';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);
afterEach(() => vi.restoreAllMocks());

const waitFor = async (fn: () => Promise<boolean>, ms = 3000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 25)); }
  return false;
};

describe('queue without Redis (inline mode)', () => {
  it('is the mode when no Redis address is set', async () => {
    const { env } = await import('../src/config/env.js');
    expect(env.queueRedisUrl).toBeUndefined();
    expect(env.queueMode).toBe('inline');
    expect(() => real.getConnection()).toThrow(/not configured/);
  });

  it('sends an email in the background of the API and records it', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ messageId: '<inline@brevo>' }), { status: 201 }));
    const log = await queueEmail({ to: 'a@example.com', toName: 'Asha', template: 'WELCOME', data: { name: 'Asha', dashboardUrl: 'https://x' } } as any);
    await real.enqueueEmailJob(String(log!._id));
    expect(await waitFor(async () => (await EmailLog.findById(log!._id))?.status === 'SENT')).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    expect((await EmailLog.findById(log!._id))!.providerMessageId).toBe('<inline@brevo>');
  });

  it('does not throw into the request when sending fails, and leaves the email for the sweep', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"message":"down"}', { status: 503 }));
    const log = await queueEmail({ to: 'b@example.com', toName: 'Ben', template: 'WELCOME', data: { name: 'Ben', dashboardUrl: 'https://x' } } as any);
    await expect(real.enqueueEmailJob(String(log!._id))).resolves.toBeUndefined();
    expect(await waitFor(async () => (await EmailLog.findById(log!._id))?.attempts === 1)).toBe(true);
    expect(['QUEUED', 'RETRYING']).toContain((await EmailLog.findById(log!._id))!.status);
  });

  it('treats reminder scheduling as a no-op (the sweep sends due reminders from MongoDB)', async () => {
    await expect(real.scheduleReminderJob('507f1f77bcf86cd799439011', new Date())).resolves.toBeUndefined();
    await expect(real.removeReminderJob('507f1f77bcf86cd799439011')).resolves.toBeUndefined();
    expect(await real.reminderJobExists('507f1f77bcf86cd799439011')).toBe(true);
  });
});

describe('a docker-only Redis address on Render', () => {
  it('is ignored with an explanation instead of retried forever', async () => {
    vi.resetModules();
    process.env.RENDER = 'true';
    process.env.QUEUE_REDIS_URL = 'redis://redis:6379';
    const { env } = await import('../src/config/env.js');
    expect(env.queueMode).toBe('inline');
    expect(env.queueNote).toMatch(/Render/);
    process.env.QUEUE_REDIS_URL = 'redis://red-abc123:6379'; // a Render Key Value address is kept
    vi.resetModules();
    expect((await import('../src/config/env.js')).env.queueMode).toBe('redis');
    delete process.env.RENDER;
    delete process.env.QUEUE_REDIS_URL;
    vi.resetModules();
  });
});
