import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { groqChat } from '../src/services/ai.service';
import { KeyPool, resetGroqPool } from '../src/services/groq-keys';

const ok = (text = 'hello') => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200 });
const fail = (status: number, headers: Record<string, string> = {}) => new Response('{"error":"nope"}', { status, headers });
const usedKeys = (f: { mock: { calls: any[][] } }) => f.mock.calls.map((c) => String(c[1].headers.authorization).replace('Bearer ', ''));
const ask = () => groqChat([{ role: 'user', content: 'hi' }]);

afterEach(() => { vi.restoreAllMocks(); resetGroqPool(); });
beforeEach(() => resetGroqPool(['k1', 'k2', 'k3']));

describe('Groq key pool', () => {
  it('spreads requests across keys in turn', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => ok());
    await ask(); await ask(); await ask(); await ask();
    expect(usedKeys(f)).toEqual(['k1', 'k2', 'k3', 'k1']);
  });

  it('fails over to the next key when one is rate-limited, and rests that key', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(fail(429, { 'retry-after': '120' })).mockImplementation(async () => ok('from k2'));
    expect(await ask()).toBe('from k2');
    expect(usedKeys(f)).toEqual(['k1', 'k2']);
    f.mockClear();
    await ask(); await ask(); await ask();
    expect(usedKeys(f)).not.toContain('k1'); // k1 is resting
  });

  it('lets a rested key back in after its rest time', () => {
    let t = 1_000_000;
    const pool = new KeyPool(['a', 'b'], () => t);
    pool.rateLimited(0, 30);
    expect(pool.order().map((k) => k.key)).toEqual(['b']);
    expect(pool.retryInSeconds).toBe(0);
    t += 31_000;
    expect(pool.order().map((k) => k.key).sort()).toEqual(['a', 'b']);
  });

  it('rests a key that Groq rejects for hours, and keeps working with the others', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(fail(401)).mockImplementation(async () => ok());
    expect(await ask()).toBe('hello');
    f.mockClear();
    for (let i = 0; i < 4; i++) await ask();
    expect(usedKeys(f)).not.toContain('k1');
  });

  it('moves on after a server error or a network failure', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(fail(503)).mockRejectedValueOnce(new Error('socket hang up')).mockImplementation(async () => ok('third key'));
    expect(await ask()).toBe('third key');
    expect(usedKeys(f)).toEqual(['k1', 'k2', 'k3']);
  });

  it('stops straight away on a bad request instead of burning every key', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => fail(400));
    await expect(ask()).rejects.toMatchObject({ statusCode: 502 });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('reports "busy" when every key is rate-limited, and does not call Groq again until one recovers', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => fail(429));
    await expect(ask()).rejects.toMatchObject({ statusCode: 429, code: 'AI_BUSY' });
    expect(f).toHaveBeenCalledTimes(3);
    f.mockClear();
    await expect(ask()).rejects.toMatchObject({ statusCode: 429, code: 'AI_BUSY' });
    expect(f).not.toHaveBeenCalled();
  });

  it('never exposes a key in an error', async () => {
    resetGroqPool(['gsk_secret_one', 'gsk_secret_two']);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => fail(500));
    const err = await ask().catch((e) => e);
    expect(JSON.stringify({ m: err.message, c: err.code, d: err.details })).not.toContain('gsk_secret');
  });
});

describe('Groq key settings', () => {
  it('reads up to 10 distinct keys from GROQ_API_KEYS (commas, spaces or lines) plus the single-key setting', async () => {
    vi.resetModules();
    const keys = Array.from({ length: 12 }, (_, i) => `gsk_key_${i}`);
    process.env.GROQ_API_KEYS = `${keys.slice(0, 6).join(',')}\n${keys.slice(6).join(' ')}, gsk_key_0, YOUR_GROQ_API_KEY`;
    process.env.GROQ_API_KEY = 'gsk_legacy';
    const { env } = await import('../src/config/env.js');
    expect(env.groqKeys).toHaveLength(10);
    expect(new Set(env.groqKeys).size).toBe(10);
    expect(env.groqKeys).not.toContain('YOUR_GROQ_API_KEY');
    expect(env.integrations.groq).toBe(true);
    delete process.env.GROQ_API_KEYS;
    process.env.GROQ_API_KEY = 'gsk_test';
    vi.resetModules();
  });
});
