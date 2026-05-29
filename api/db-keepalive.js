export const config = { runtime: 'edge' };

// Pings Supabase every few days (via Vercel Cron — see vercel.json) to keep the
// free-tier project from hibernating, independent of GitHub repo activity.

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_KEY;

function getEnv(key) {
  return typeof process !== 'undefined' && process.env ? process.env[key] : '';
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export default async function handler(req) {
  // Vercel Cron invokes with User-Agent "vercel-cron/1.0". Also accept an
  // authorized CRON_SECRET bearer if one is configured. Reject everything else.
  const ua = (req.headers.get('user-agent') || '').toLowerCase();
  const cronSecret = getEnv('CRON_SECRET');
  const auth = req.headers.get('authorization') || '';
  const isVercelCron = ua.startsWith('vercel-cron/');
  const hasSecret = cronSecret && auth === `Bearer ${cronSecret}`;
  if (!isVercelCron && !hasSecret) {
    return json({ error: 'Unauthorized' }, 401);
  }

  if (!SB_URL || !SB_KEY) {
    console.error('[db-keepalive] SUPABASE_URL / SUPABASE_KEY not configured');
    return json({ ok: false, error: 'SUPABASE_URL / SUPABASE_KEY not configured' }, 500);
  }

  const now = new Date().toISOString();
  try {
    const res = await fetch(`${SB_URL}/rest/v1/site_visits?select=id&limit=1`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Accept: 'application/json' },
    });
    if (res.ok) {
      console.log(`[${now}] DB ping OK (${res.status})`);
      return json({ ok: true, status: res.status, ts: now }, 200);
    }
    const body = await res.text();
    console.error(`[${now}] DB ping FAILED (${res.status}): ${body}`);
    return json({ ok: false, status: res.status, ts: now }, 502);
  } catch (err) {
    console.error(`[${now}] DB ping ERROR: ${err.message}`);
    return json({ ok: false, error: err.message, ts: now }, 500);
  }
}
