import { env } from '../config/env';

/** Groq free tier: each key has its own rate limit. We rotate across up to 10 keys and rest the ones that are limited. */
export const MAX_GROQ_KEYS = 10;
const DEFAULT_RATE_LIMIT_REST_MS = 60_000;
const MAX_REST_MS = 24 * 3600_000;
const INVALID_KEY_REST_MS = 6 * 3600_000;

/**
 * Round-robin pool with per-key rest periods.
 * - Every call starts at the next key, so load is spread over all keys.
 * - A key that hit its rate limit (429) rests for the time Groq asked for.
 * - A key Groq rejects (401/403) rests for hours, so a bad key never slows requests down.
 * Keys are never logged; use the index.
 */
export class KeyPool {
  private next = 0;
  private resting = new Map<number, number>();

  constructor(private keys: string[], private now: () => number = Date.now) {
    this.keys = [...new Set(keys.map((k) => k.trim()).filter(Boolean))].slice(0, MAX_GROQ_KEYS);
  }

  get size() { return this.keys.length; }

  /** Keys to try for one request, in order. Resting keys are skipped. */
  order(): { index: number; key: string }[] {
    const n = this.keys.length;
    if (!n) return [];
    const start = this.next;
    this.next = (this.next + 1) % n;
    const out: { index: number; key: string }[] = [];
    for (let i = 0; i < n; i++) {
      const index = (start + i) % n;
      if ((this.resting.get(index) ?? 0) <= this.now()) out.push({ index, key: this.keys[index] });
    }
    return out;
  }

  rest(index: number, ms: number) {
    this.resting.set(index, this.now() + Math.min(Math.max(ms, 1_000), MAX_REST_MS));
  }
  rateLimited(index: number, retryAfterSeconds?: number) {
    this.rest(index, retryAfterSeconds && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : DEFAULT_RATE_LIMIT_REST_MS);
  }
  rejected(index: number) { this.rest(index, INVALID_KEY_REST_MS); }

  /** How many keys can be used right now. */
  get ready() { return this.keys.filter((_, i) => (this.resting.get(i) ?? 0) <= this.now()).length; }
  /** Seconds until some key is usable again (0 if one is usable now). */
  get retryInSeconds() {
    if (this.ready) return 0;
    const soonest = Math.min(...[...this.resting.values()]);
    return Math.max(1, Math.ceil((soonest - this.now()) / 1000));
  }
}

let pool: KeyPool | null = null;
export const groqPool = () => (pool ??= new KeyPool(env.groqKeys));
/** For tests. */
export const resetGroqPool = (keys?: string[]) => { pool = keys ? new KeyPool(keys) : null; };
