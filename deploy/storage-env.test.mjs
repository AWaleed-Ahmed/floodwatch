import test from 'node:test';
import assert from 'node:assert/strict';
import { classApiEnvironment, verifyClassDatabase } from './storage-env.mjs';

const base = { DEMO_SESSION_SECRET: 'test-only', SUPABASE_URL: 'https://abc123.supabase.co/',
  SUPABASE_SERVICE_KEY: 'sb_secret_example' };
test('local memory ignores stray keys and leaves the automatic scheduler off', () => {
  const out = classApiEnvironment({ ...base, ALERT_SCHEDULER_ENABLED: 'true' });
  assert.equal(out.SUPABASE_URL, '');
  assert.equal(out.SUPABASE_SERVICE_KEY, '');
  assert.equal(out.ALERT_SCHEDULER_ENABLED, 'false');
  assert.notEqual(out.AUTH_SECRET, base.DEMO_SESSION_SECRET);
});
test('hosted class app does not silently fall back to an empty local store', () => {
  assert.throws(() => classApiEnvironment({ ...base, RENDER: 'true' }), /hosted class demo/);
});
test('valid hosted opt-in gives the server only the credentials it needs', () => {
  const out = classApiEnvironment({ ...base, RENDER: 'true', DEMO_STORAGE_MODE: 'supabase',
    AUTH_SECRET: 'separate', SUPABASE_PUBLISHABLE_KEY: 'discard' });
  assert.equal(out.SUPABASE_URL, 'https://abc123.supabase.co');
  assert.equal(out.SUPABASE_SERVICE_KEY, 'sb_secret_example');
  assert.equal(out.SUPABASE_PUBLISHABLE_KEY, '');
  assert.equal(out.AUTH_SECRET, 'separate');
});
for (const bad of [{ SUPABASE_URL: 'https://abc.supabase.co.example.org' },
  { SUPABASE_URL: 'http://abc.supabase.co' }, { SUPABASE_URL: 'https://abc.supabase.co/rest/v1' },
  { SUPABASE_SERVICE_KEY: '' }, { SUPABASE_SERVICE_KEY: 'sb_publishable_example' }]) {
  test('invalid or incomplete storage settings fail closed: ' + Object.keys(bad).join(','), () => {
    assert.throws(() => classApiEnvironment({ ...base, DEMO_STORAGE_MODE: 'supabase', ...bad }),
      /server-side key/);
  });
}


test('schema preflight makes read-only limited requests and permits empty transactional tables', async () => {
  const api = classApiEnvironment({ ...base, DEMO_STORAGE_MODE: 'supabase' });
  const calls = [];
  await verifyClassDatabase(api, async (url, options) => {
    calls.push(new URL(url));
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.apikey, base.SUPABASE_SERVICE_KEY);
    assert.equal(options.headers.Authorization, undefined);
    return {ok: true, json: async () => url.includes('/incidents?') ? [] : [{id: 'test'}]};
  });
  assert.equal(calls.length, 12);
  assert.ok(calls.every(url => url.searchParams.get('limit') === '1'));
});

test('empty demo-area table and missing schema do not pass preflight', async () => {
  const api = classApiEnvironment({ ...base, DEMO_STORAGE_MODE: 'supabase' });
  await assert.rejects(verifyClassDatabase(api, async (url) => ({
    ok: true, json: async () => url.includes('/areas?') ? [] : [{id: 'test'}],
  })), /preflight failed for areas/);
  await assert.rejects(verifyClassDatabase(api, async (url) => ({
    ok: !url.includes('/shelters?'), json: async () => [{id: 'test'}],
  })), /preflight failed for shelters/);
});
