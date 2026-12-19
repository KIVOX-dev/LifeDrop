import 'dotenv/config';
import { z } from 'zod';

const placeholder = (v?: string) => !v || v.startsWith('YOUR_') || v.includes('REPLACE_WITH');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  // On Render, RENDER_EXTERNAL_URL is the service's public address, so these work without any setting.
  CLIENT_URL: z.string().default(process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173'),
  API_BASE_URL: z.string().default(process.env.RENDER_EXTERNAL_URL ? `${process.env.RENDER_EXTERNAL_URL}/api/v1` : 'http://localhost:5000/api/v1'),
  // The built website is served by the API itself (one service, one address, cookies stay same-site).
  SERVE_CLIENT: z.enum(['true', 'false']).optional(),
  CLIENT_DIST: z.string().default('public'),
  MONGODB_URI: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  TRUST_PROXY: z.coerce.number().default(1),

  BREVO_API_KEY: z.string().optional(),
  BREVO_SENDER_EMAIL: z.string().optional(),
  BREVO_SENDER_NAME: z.string().default('Dhaanam'),
  BREVO_WEBHOOK_SECRET: z.string().optional(),

  B2_ENDPOINT: z.string().optional(),
  B2_REGION: z.string().optional(),
  B2_BUCKET_NAME: z.string().optional(),
  B2_KEY_ID: z.string().optional(),
  B2_APPLICATION_KEY: z.string().optional(),

  /** Up to 10 free-tier keys, separated by commas, spaces or new lines. GROQ_API_KEY (one key) still works. */
  GROQ_API_KEYS: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('llama-3.1-8b-instant'),

  /** Optional. Set it to run email and reminders through Redis; leave it empty to run them inside the API itself. */
  QUEUE_REDIS_URL: z.string().optional(),
  RUN_WORKERS: z.enum(['true', 'false']).default('true'),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),

  SEED_SUPER_ADMIN_EMAIL: z.string().optional(),
  SEED_SUPER_ADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:\n', parsed.error.issues.map((i) => ` - ${i.path.join('.')}: ${i.message}`).join('\n'));
  process.exit(1);
}
const e = parsed.data;

if (e.NODE_ENV === 'production') {
  for (const k of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
    if (placeholder(e[k])) {
      // eslint-disable-next-line no-console
      console.error(`${k} still has a placeholder value. Generate a strong secret.`);
      process.exit(1);
    }
  }
  if (e.JWT_ACCESS_SECRET === e.JWT_REFRESH_SECRET) {
    // eslint-disable-next-line no-console
    console.error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ.');
    process.exit(1);
  }
}

// A Redis address copied from docker-compose or a laptop (host "redis" or "localhost") cannot work on Render.
// Ignore it there instead of retrying forever, and say so in the log.
const dockerOnlyRedis = /^rediss?:\/\/(?:[^@/]*@)?(?:redis|localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i;
let queueRedisUrl = e.QUEUE_REDIS_URL?.trim() || undefined;
let queueNote: string | undefined;
if (queueRedisUrl && process.env.RENDER === 'true' && dockerOnlyRedis.test(queueRedisUrl)) {
  queueNote = 'QUEUE_REDIS_URL points at a docker-compose or local host, which does not exist on Render. Ignoring it and running the queue inside the API. Link a Render Key Value instead, or remove the variable.';
  queueRedisUrl = undefined;
}

const groqKeys = [...new Set(`${e.GROQ_API_KEYS ?? ''},${e.GROQ_API_KEY ?? ''}`.split(/[\s,;]+/).filter((k) => k && !placeholder(k)))].slice(0, 10);

export const env = {
  ...e,
  groqKeys,
  queueRedisUrl,
  /** 'redis': BullMQ on Redis. 'inline': jobs run inside this process and MongoDB is the only store. */
  queueMode: (queueRedisUrl ? 'redis' : 'inline') as 'redis' | 'inline',
  queueNote,
  serveClient: e.SERVE_CLIENT ? e.SERVE_CLIENT === 'true' : e.NODE_ENV === 'production',
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  clientOrigins: e.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),
  cookieSecure: e.COOKIE_SECURE ? e.COOKIE_SECURE === 'true' : e.NODE_ENV === 'production',
  integrations: {
    brevo: !placeholder(e.BREVO_API_KEY) && !placeholder(e.BREVO_SENDER_EMAIL),
    b2:
      !placeholder(e.B2_ENDPOINT) &&
      !placeholder(e.B2_BUCKET_NAME) &&
      !placeholder(e.B2_KEY_ID) &&
      !placeholder(e.B2_APPLICATION_KEY),
    groq: groqKeys.length > 0 && !placeholder(e.GROQ_MODEL),
  },
};

export type Env = typeof env;
