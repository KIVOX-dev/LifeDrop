import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

let dir: string;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dhaanam-web-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Dhaanam</title><div id="root"></div>');
  fs.writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *');
  app = createApp({ clientDir: dir });
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('website served by the API', () => {
  it('opens the app on page addresses and never caches the page itself', async () => {
    for (const url of ['/', '/requirements', '/dashboard/profile', '/reset-password?token=abc']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('serves build files with long caching, and other files from the site folder', async () => {
    const asset = await request(app).get('/assets/app-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers['cache-control']).toMatch(/max-age=31536000.*immutable/);
    expect((await request(app).get('/assets/missing.js')).status).toBe(404);
    expect((await request(app).get('/robots.txt')).text).toContain('User-agent');
  });

  it('keeps the API and its errors as they were', async () => {
    expect((await request(app).get('/api/v1/health')).headers['content-type']).toMatch(/json/);
    const unknown = await request(app).get('/api/v1/nope');
    expect(unknown.status).toBe(404);
    expect(unknown.headers['content-type']).toMatch(/json/);
    expect((await request(app).get('/api/docs.json')).status).toBe(200);
  });

  it('allows certificate previews from the storage provider, and nothing risky', async () => {
    const csp = String((await request(app).get('/')).headers['content-security-policy']);
    expect(csp).toContain("script-src 'self'");
    expect(csp).toMatch(/img-src [^;]*https:/);
    expect(csp).toMatch(/frame-src [^;]*https:/);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
  });

  it('does not serve the website when none is configured', async () => {
    expect((await request(createApp()).get('/requirements')).status).toBe(404);
  });
});
