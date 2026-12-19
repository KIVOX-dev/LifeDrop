import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

/**
 * Persistent job queue (BullMQ on Redis, AOF enabled in docker-compose).
 * MongoDB remains the source of truth: EmailLog and Reminder documents are re-queued
 * by the maintenance sweep if Redis ever loses state.
 */
export const QUEUE_NAMES = {
  email: 'lifedrop-email',
  reminders: 'lifedrop-reminders',
  maintenance: 'lifedrop-maintenance',
} as const;

let connection: IORedis | null = null;
const queues = new Map<string, Queue>();

const inline = () => env.queueMode === 'inline';

export const getConnection = () => {
  if (!env.queueRedisUrl) throw new Error('Redis is not configured (QUEUE_REDIS_URL)');
  if (!connection) {
    connection = new IORedis(env.queueRedisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      // Back off up to 30 seconds between attempts instead of hammering an unreachable server.
      retryStrategy: (times) => Math.min(times * 1_000, 30_000),
    });
    // One line per half minute, not one per retry.
    let lastLogged = 0;
    let suppressed = 0;
    connection.on('error', (err) => {
      if (Date.now() - lastLogged < 30_000) { suppressed++; return; }
      logger.error({ err: err.message, suppressedSinceLast: suppressed }, 'redis error');
      lastLogged = Date.now();
      suppressed = 0;
    });
  }
  return connection;
};

export const getQueue = (name: string) => {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: getConnection() });
    queues.set(name, q);
  }
  return q;
};

/**
 * Redis being slow or down must never freeze a web request: give up after a few seconds. Callers already treat a
 * failed enqueue as recoverable (the maintenance sweep re-queues anything still waiting in MongoDB), and job ids make
 * a late success harmless.
 */
const QUEUE_TIMEOUT_MS = 4_000;
const bounded = <T>(work: Promise<T>, what: string): Promise<T> =>
  Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`queue unavailable (${what})`)), QUEUE_TIMEOUT_MS).unref())]);

export const EMAIL_ATTEMPTS = 5;

/**
 * Inline mode (no Redis): send in the background of this process. If it fails, the email stays QUEUED/RETRYING in
 * MongoDB and the maintenance sweep tries again, so nothing is lost on a restart either.
 */
type InlineSender = (emailLogId: string) => Promise<unknown>;
let inlineSender: InlineSender | null = null;
/** The email service registers how to send one email, so this module never imports it (no circular import). */
export const setInlineEmailSender = (fn: InlineSender) => { inlineSender = fn; };

// Redis queues de-duplicate by job id; inline mode does the same with the ids currently being sent.
const sending = new Set<string>();

async function sendInline(emailLogId: string) {
  if (sending.has(emailLogId)) return;
  sending.add(emailLogId);
  try {
    await inlineSender?.(emailLogId);
  } catch (err: any) {
    logger.warn({ err: err.message, emailLogId }, 'inline email attempt failed; the sweep will retry');
  } finally {
    sending.delete(emailLogId);
  }
}

export async function enqueueEmailJob(emailLogId: string) {
  if (inline()) {
    setImmediate(() => void sendInline(emailLogId));
    return;
  }
  await bounded(getQueue(QUEUE_NAMES.email).add(
    'send',
    { emailLogId },
    {
      // jobId makes enqueueing idempotent per EmailLog.
      jobId: `email-${emailLogId}`,
      attempts: EMAIL_ATTEMPTS,
      backoff: { type: 'exponential', delay: 30_000 },
      removeOnComplete: { age: 24 * 3600, count: 5000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  ), 'email');
}

const reminderJobId = (id: string) => `reminder-${id}`;

export async function scheduleReminderJob(reminderId: string, runAt: Date) {
  if (inline()) return; // reminders are stored in MongoDB and the sweep sends the ones that are due
  const q = getQueue(QUEUE_NAMES.reminders);
  await removeReminderJob(reminderId);
  await bounded(q.add(
    'followup',
    { reminderId },
    {
      jobId: reminderJobId(reminderId),
      delay: Math.max(0, runAt.getTime() - Date.now()),
      attempts: 5,
      backoff: { type: 'exponential', delay: 60_000 },
      removeOnComplete: true,
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  ), 'reminder');
}

export async function removeReminderJob(reminderId: string) {
  if (inline()) return;
  const job = await bounded(getQueue(QUEUE_NAMES.reminders).getJob(reminderJobId(reminderId)), 'reminder');
  if (job) await job.remove().catch(() => undefined);
}

export async function reminderJobExists(reminderId: string) {
  if (inline()) return true; // nothing to repair: there is no separate queue
  return !!(await getQueue(QUEUE_NAMES.reminders).getJob(reminderJobId(reminderId)));
}

export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close()));
  queues.clear();
  if (connection) {
    await connection.quit().catch(() => undefined);
    connection = null;
  }
}
