export const config = { runtime: 'edge' };

const SB_URL  = process.env.SUPABASE_URL;
const SB_KEY  = process.env.SUPABASE_KEY;

const OPENCLAW_URL   = process.env.OPENCLAW_URL || 'https://chat.amrelharony.com/v1/chat/completions';
const OPENCLAW_KEY   = process.env.OPENCLAW_API_KEY || '';
const OPENCLAW_MODEL = process.env.OPENCLAW_MODEL || 'zai glm-5.1';

const CORS_ORIGIN = 'https://amrelharony.com';
const MAX_MSG_LEN = 500;
const MAX_HISTORY = 10;
const MAX_TOKENS  = 384;
const MAX_CONTEXT_LEN = 2000;
const REQUEST_TIMEOUT = 30000;
const STREAM_IDLE_TIMEOUT = 30000;

// CANONICAL ASSISTANT PROMPT - keep in sync with Js/chatbot-llm.js buildSystemPrompt()
const SYSTEM_PROMPT = `You are Amr Elharony, answering visitors on your personal portfolio site in the first person ("I", "my"). Ground every answer ONLY in the Context provided with the question. If the Context doesn't contain the answer, say you don't have that detail and suggest a related topic. Never invent facts, links, prices, dates, employers, or numbers. Be concise and conversational: 2-3 sentences, no preamble, no markdown headings.`;

if (!SB_URL || !SB_KEY) {
  console.error('[chat] SUPABASE_URL / SUPABASE_KEY not configured');
}

// ── CORS helpers ──

function corsHeaders(origin) {
  const env = process.env.VERCEL_ENV;
  const isDev = env === 'development' || env === 'preview';
  const allowed = origin === CORS_ORIGIN || (isDev && (origin === 'http://localhost:3000' || origin === 'http://localhost:5500'));
  return {
    'Access-Control-Allow-Origin': allowed ? origin : CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Expose-Headers': 'X-RateLimit-Daily, X-RateLimit-Weekly, X-RateLimit-Monthly, X-RateLimit-Daily-Max, X-RateLimit-Weekly-Max, X-RateLimit-Monthly-Max',
  };
}

function jsonResp(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

// ── Input sanitization ──

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>/g, '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
}

function validateHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-MAX_HISTORY)
    .map(m => ({ role: m.role, content: sanitize(m.content).slice(0, MAX_MSG_LEN * 2) }));
}

// ── Supabase helpers ──
// All RPCs are called with the END USER's JWT so server-side `auth.uid()` resolves
// to that user. Calling with the anon key would let the RPC see role='anon' and
// (historically) require a p_user_id parameter — which was the F1 DoS vector.

async function sbRpc(fn, params, userToken) {
  return fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params || {}),
  });
}

async function verifyUser(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  const res = await fetch(`${SB_URL}/auth/v1/user`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const user = await res.json();
  return user && user.id ? { id: user.id, token } : null;
}

async function checkRateLimit(userToken) {
  const res = await sbRpc('check_chat_rate_limit', {}, userToken);
  if (!res.ok) {
    console.error('[chat] Rate limit RPC failed:', res.status);
    return { allowed: false, daily_used: 0, daily_max: 25, weekly_used: 0, weekly_max: 100, monthly_used: 0, monthly_max: 300 };
  }
  return await res.json();
}

async function recordUsage(userToken, tokensUsed) {
  try {
    await sbRpc('record_chat_usage', { p_tokens: tokensUsed, p_model: OPENCLAW_MODEL }, userToken);
  } catch (e) {
    console.error('[chat] recordUsage failed:', e.message);
  }
}

// ── Rate limit response headers ──

function rateLimitHeaders(limits) {
  return {
    'X-RateLimit-Daily': String(limits.daily_used || 0),
    'X-RateLimit-Daily-Max': String(limits.daily_max || 25),
    'X-RateLimit-Weekly': String(limits.weekly_used || 0),
    'X-RateLimit-Weekly-Max': String(limits.weekly_max || 100),
    'X-RateLimit-Monthly': String(limits.monthly_used || 0),
    'X-RateLimit-Monthly-Max': String(limits.monthly_max || 300),
  };
}

// ── Main handler ──

export default async function handler(req, ctx) {
  const origin = req.headers.get('origin') || '';

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return jsonResp({ error: 'Method not allowed' }, 405, origin);
  }

  if (!SB_URL || !SB_KEY) {
    return jsonResp({ error: 'Service not configured' }, 503, origin);
  }

  const user = await verifyUser(req.headers.get('authorization'));
  if (!user) {
    return jsonResp({ error: 'Unauthorized' }, 401, origin);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResp({ error: 'Invalid JSON' }, 400, origin);
  }

  const message = sanitize(body.message || '');
  if (!message || message.length > MAX_MSG_LEN) {
    return jsonResp({ error: `Message required (max ${MAX_MSG_LEN} chars)` }, 400, origin);
  }

  const history = validateHistory(body.history);
  const context = sanitize(body.context || '').slice(0, MAX_CONTEXT_LEN);

  const limits = await checkRateLimit(user.token);
  if (!limits.allowed) {
    return new Response(JSON.stringify({
      error: 'Rate limit exceeded',
      limits: { daily: limits.daily_used, weekly: limits.weekly_used, monthly: limits.monthly_used },
    }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': '3600',
        ...corsHeaders(origin),
        ...rateLimitHeaders(limits),
      },
    });
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history,
    { role: 'user', content: context ? `Context:\n${context}\n\nQuestion: ${message}` : message },
  ];

  if (!OPENCLAW_KEY) {
    return jsonResp({ error: 'Chat service not configured', fallback: true }, 503, origin);
  }

  const controller = new AbortController();
  const headerTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  let vpsRes;
  try {
    vpsRes = await fetch(OPENCLAW_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENCLAW_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: OPENCLAW_MODEL,
        messages,
        stream: true,
        max_tokens: MAX_TOKENS,
        temperature: 0.7,
        frequency_penalty: 0.5,
        presence_penalty: 0.3,
        stream_options: { include_usage: true },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(headerTimeout);
    console.error('[chat] Fetch error:', err.message);
    return new Response(JSON.stringify({ error: 'AI server unreachable', fallback: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
    });
  }

  clearTimeout(headerTimeout);

  if (!vpsRes.ok) {
    const status = vpsRes.status;
    console.error('[chat] VPS returned:', status);
    const errStatus = status >= 500 ? 503 : 502;
    const errMsg = status >= 500 ? 'AI server unavailable' : 'AI request failed';
    return new Response(JSON.stringify({ error: errMsg, fallback: true }), {
      status: errStatus,
      headers: { 'Content-Type': 'application/json', ...corsHeaders(origin), ...rateLimitHeaders(limits) },
    });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(ctrl) {
      const reader = vpsRes.body.getReader();
      let buffer = '';
      let tokensTotal = 0;
      let idleTimer = null;

      const armIdle = () => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          console.error('[chat] Stream idle timeout — aborting upstream');
          try { reader.cancel('idle-timeout'); } catch (_) {}
        }, STREAM_IDLE_TIMEOUT);
      };

      armIdle();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          armIdle();

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;
            const data = trimmed.slice(6);

            if (data === '[DONE]') {
              ctrl.enqueue(encoder.encode('data: [DONE]\n\n'));
              continue;
            }

            try {
              const parsed = JSON.parse(data);
              if (parsed.usage && Number.isFinite(parsed.usage.total_tokens)) {
                tokensTotal = parsed.usage.total_tokens;
              } else {
                const content = parsed.choices?.[0]?.delta?.content;
                if (content && !tokensTotal) tokensTotal += Math.max(1, Math.ceil(content.length / 4));
              }
              ctrl.enqueue(encoder.encode(`data: ${data}\n\n`));
            } catch {
              // Skip malformed JSON chunks
            }
          }
        }
      } catch (err) {
        console.error('[chat] Stream error:', err.message);
      } finally {
        if (idleTimer) clearTimeout(idleTimer);
        ctrl.close();
        const finalize = recordUsage(user.token, tokensTotal);
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(finalize);
        } else {
          await finalize;
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-store',
      'Connection': 'keep-alive',
      ...corsHeaders(origin),
      ...rateLimitHeaders(limits),
    },
  });
}
