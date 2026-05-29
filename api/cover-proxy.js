export const config = { runtime: 'edge' };

const ALLOWED_HOST = 'ninughddcomniliqimlu.supabase.co';
const MAX_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT = 8000;
const ALLOWED_CT = /^image\/(png|jpe?g|webp|gif|avif)(;|$)/i;

export default async function handler(req) {
  const url = new URL(req.url);
  const imageUrl = url.searchParams.get('url');

  if (!imageUrl) return new Response('Missing url parameter', { status: 400 });

  let parsed;
  try { parsed = new URL(imageUrl); } catch (_) {
    return new Response('Invalid url', { status: 400 });
  }

  const hostname = (parsed.hostname || '').toLowerCase();
  if (hostname !== ALLOWED_HOST) return new Response('Forbidden host', { status: 403 });
  if (parsed.protocol !== 'https:') return new Response('HTTPS required', { status: 403 });
  if (parsed.port && parsed.port !== '443') return new Response('Invalid port', { status: 403 });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);

  let imgRes;
  try {
    imgRes = await fetch(imageUrl, { signal: ctrl.signal });
  } catch (e) {
    clearTimeout(timer);
    console.error('[cover-proxy] Image fetch failed:', e.message);
    return new Response('Failed to fetch image', { status: 502 });
  }
  clearTimeout(timer);

  if (!imgRes.ok) return new Response('Image not found', { status: 404 });

  const upstreamCT = imgRes.headers.get('content-type') || '';
  if (!ALLOWED_CT.test(upstreamCT)) {
    return new Response('Unsupported content type', { status: 415 });
  }

  const declaredLen = parseInt(imgRes.headers.get('content-length') || '0', 10);
  if (declaredLen > MAX_BYTES) {
    return new Response('Image too large (max 5MB)', { status: 413 });
  }

  // Stream-and-cap: read incrementally so a chunked-encoded upstream response
  // (no Content-Length) can't OOM the edge worker by sending hundreds of MB.
  const reader = imgRes.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        try { await reader.cancel(); } catch (_) {}
        return new Response('Image too large (max 5MB)', { status: 413 });
      }
      chunks.push(value);
    }
  } catch (e) {
    console.error('[cover-proxy] Stream read failed:', e.message);
    return new Response('Failed to fetch image', { status: 502 });
  }

  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const c of chunks) { body.set(c, offset); offset += c.byteLength; }

  const origin = req.headers.get('origin') || '';
  const allowed = ['https://amrelharony.com', 'https://www.amrelharony.com'];
  const allowOrigin = allowed.indexOf(origin) !== -1 ? origin : 'https://amrelharony.com';

  return new Response(body, {
    headers: {
      'Content-Type': upstreamCT,
      'Cache-Control': 'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': allowOrigin,
      'X-Content-Type-Options': 'nosniff',
    }
  });
}
