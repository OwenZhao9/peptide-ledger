import { AiConfig } from '../types';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function getChatCompletionsUrl(provider: AiConfig['provider']): string {
  switch (provider) {
    case 'openrouter':
      return 'https://openrouter.ai/api/v1/chat/completions';
    case 'deepseek':
      return 'https://api.deepseek.com/v1/chat/completions';
    default:
      return 'https://api.openai.com/v1/chat/completions';
  }
}

/**
 * Calls an OpenAI-compatible chat completion endpoint directly from the browser
 * using the user's own API key. Throws an Error with a readable message on failure.
 */
export async function requestChatCompletion(
  config: AiConfig,
  messages: ChatMessage[]
): Promise<string> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) throw new Error('No API key configured.');

  const res = await fetch(getChatCompletionsUrl(config.provider), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: config.model.trim() || 'gpt-4o-mini',
      messages,
    }),
  });

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const payload = data as { error?: { message?: unknown } } | null;
    const detail =
      payload && payload.error && typeof payload.error.message === 'string'
        ? payload.error.message
        : `HTTP ${res.status}`;
    throw new Error(detail);
  }

  const content = (data as { choices?: { message?: { content?: unknown } }[] } | null)
    ?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The provider returned an empty response.');
  }
  return content;
}

/**
 * Calls the hosted assistant proxy (Cloudflare Pages Function at /api/chat).
 * Used when the visitor has not configured a personal API key. The proxy keeps
 * the provider key server-side and applies rate limiting.
 */
export async function requestHostedAssistant(
  mode: 'extract' | 'qa',
  text: string
): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, text }),
    });
  } catch {
    throw new Error('Hosted assistant is unreachable. Check your connection or add your own API key in Settings.');
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error('Hosted assistant is not available on this deployment. Add your own API key in Settings.');
  }

  const data = (await res.json().catch(() => null)) as {
    content?: unknown;
    error?: unknown;
  } | null;

  if (!res.ok) {
    const detail = data && typeof data.error === 'string' ? data.error : 'HTTP ' + res.status;
    throw new Error(detail);
  }
  const content = data?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The assistant returned an empty response.');
  }
  return content;
}
