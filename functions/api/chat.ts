// Cloudflare Pages Function: server-side proxy for the hosted assistant.
// The DeepSeek key lives only in the Pages secret store; it is never shipped
// to the browser and never committed to the repository.

interface Env {
  DEEPSEEK_API_KEY?: string;
  DEEPSEEK_BASE_URL?: string;
}

interface ChatContext {
  request: Request;
  env: Env;
}

const SYSTEMS: Record<'extract' | 'qa', string> = {
  extract:
    'You extract fields from a certificate of analysis. Reply with strict JSON only, keys: purity, lot, mass, endotoxin, heavyMetals. Copy values only if they appear verbatim in the text. If a field is absent, return "Not detected". Never guess, never compute, never evaluate quality, never give dosing or purchasing advice.',
  qa: 'You are an objective scientific literature assistant for PeptideLedger. Explain mechanisms, half-life, storage stability and clinical vs preclinical evidence levels concisely. STRICT RULES: never recommend human dosages, never prescribe protocols, never suggest vendors, never invent citations.',
};

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

/** Best-effort in-memory rate limit per client IP (per isolate). */
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 2000) {
    hits.forEach((times, key) => {
      if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    });
  }
  return false;
}

function json(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestPost(context: ChatContext): Promise<Response> {
  const { request, env } = context;

  // Same-origin only: reject browser requests coming from other sites.
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const selfUrl = new URL(request.url);
      if (originUrl.host !== selfUrl.host) {
        return json({ error: 'Cross-origin requests are not allowed.' }, 403);
      }
    } catch {
      return json({ error: 'Bad origin header.' }, 403);
    }
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > 8000) {
    return json({ error: 'Request too large.' }, 413);
  }

  let body: { mode?: unknown; text?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const mode = body.mode === 'extract' ? 'extract' : body.mode === 'qa' ? 'qa' : null;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!mode || !text) return json({ error: 'Missing mode or text.' }, 400);
  if (text.length > 4000) return json({ error: 'Input is too long (max 4000 characters).' }, 413);

  const key = (env.DEEPSEEK_API_KEY ?? '').trim();
  if (!key) return json({ error: 'Hosted assistant is not configured.' }, 503);

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (rateLimited(ip)) {
    return json({ error: 'Rate limit reached. Please try again in a few minutes.' }, 429);
  }

  const baseUrl = (env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const upstream = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        temperature: mode === 'extract' ? 0 : 0.3,
        max_tokens: mode === 'extract' ? 420 : 700,
        messages: [
          { role: 'system', content: SYSTEMS[mode] },
          { role: 'user', content: text },
        ],
      }),
      signal: controller.signal,
    });

    let data: { choices?: { message?: { content?: unknown } }[]; error?: { message?: unknown } } | null = null;
    try {
      data = await upstream.json();
    } catch {
      data = null;
    }

    if (!upstream.ok) {
      const detail = data && data.error && typeof data.error.message === 'string' ? data.error.message : '';
      const status = upstream.status === 429 ? 429 : 502;
      return json({ error: (detail || 'Upstream HTTP ' + upstream.status).slice(0, 200) }, status);
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return json({ error: 'The model returned an empty response.' }, 502);
    }
    return json({ content }, 200);
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    return json({ error: aborted ? 'Model request timed out.' : 'Upstream request failed.' }, 504);
  } finally {
    clearTimeout(timer);
  }
}
