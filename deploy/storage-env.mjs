import { createHmac } from 'node:crypto';

export function classApiEnvironment(env) {
  const mode = env.DEMO_STORAGE_MODE || 'memory';
  if (mode !== 'memory' && mode !== 'supabase') {
    throw new Error('DEMO_STORAGE_MODE must be memory or supabase.');
  }

  const api = {
    ...env,
    SUPABASE_URL: '',
    SUPABASE_SERVICE_KEY: '',
    SUPABASE_PUBLISHABLE_KEY: '',
    ALERT_SCHEDULER_ENABLED: 'false',
    AUTH_SECRET: env.AUTH_SECRET || createHmac('sha256', env.DEMO_SESSION_SECRET || '')
      .update('floodwatch-class-api-auth-v1').digest('hex'),
  };
  if (mode === 'supabase') {
    const url = (env.SUPABASE_URL || '').trim().replace(/\/$/, '');
    const key = (env.SUPABASE_SERVICE_KEY || '').trim();
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
        !/^(?:sb_secret_[A-Za-z0-9_-]+|[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.test(key)) {
      throw new Error('Supabase mode requires a project URL and a server-side key.');
    }
    api.SUPABASE_URL = url;
    api.SUPABASE_SERVICE_KEY = key;
  }
  if (env.RENDER === 'true' && mode !== 'supabase') {
    throw new Error('The hosted class demo requires explicitly configured Supabase storage.');
  }
  return api;
}

const requiredTables = {
  areas: 'id', shelters: 'id', alert_rules: 'area_id', alerts: 'id',
  subscriptions: 'id', baselines: 'area_id', incidents: 'id', supplies: 'id',
  allocations: 'id', teams: 'id', volunteers: 'id', users: 'id',
};
const seededTables = new Set(['areas', 'supplies', 'teams', 'users']);

export async function verifyClassDatabase(api, fetcher = fetch) {
  if (!api.SUPABASE_URL) return;
  const key = api.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, 'User-Agent': 'FloodWatchClass/1.0' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key;
  await Promise.all(Object.entries(requiredTables).map(async ([table, column]) => {
    const path = table + '?select=' + column + '&limit=1';
    try {
      const result = await fetcher(api.SUPABASE_URL + '/rest/v1/' + path, {
        headers, redirect: 'error', signal: AbortSignal.timeout(8000),
      });
      if (!result.ok) throw new Error('unreadable table');
      const rows = await result.json();
      if (!Array.isArray(rows) || (seededTables.has(table) && !rows.length)) {
        throw new Error('missing seed rows');
      }
    } catch {
      throw new Error('Supabase preflight failed for ' + table + '. Check access, schema, and seed rows.');
    }
  }));
}
