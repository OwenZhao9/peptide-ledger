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

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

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
