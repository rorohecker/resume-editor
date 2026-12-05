/**
 * Subscription-friendly AI path: users with Claude / ChatGPT / Gemini free or
 * paid *chat* plans (not API billing) can copy a prompt into the vendor's web
 * app and paste the reply back. This stays ToS-safe — we never ask for chat
 * credentials or route subscription traffic through a third-party login.
 *
 * OpenAI's "Sign in with ChatGPT" plan-sharing is partner-only and needs a
 * backend; Anthropic forbids third-party Claude.ai OAuth. Copy/paste is the
 * portable option for a static, local-first app.
 */

export type ChatWebTarget = 'claude' | 'chatgpt' | 'gemini';

export const CHAT_WEB_TARGETS: {
  id: ChatWebTarget;
  label: string;
  url: string;
}[] = [
  { id: 'claude', label: 'Claude', url: 'https://claude.ai/new' },
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app' },
];

/** Wrap a feature prompt so chat UIs treat it as a single task. */
export function wrapChatWebPrompt(prompt: string, featureHint?: string): string {
  const hint = featureHint?.trim();
  const header = hint
    ? `You are helping edit a resume inside a local browser app (${hint}).`
    : 'You are helping edit a resume inside a local browser app.';
  return [
    header,
    'Follow the instructions exactly. If JSON is requested, return only valid JSON with no markdown fences or commentary.',
    '',
    prompt.trim(),
  ].join('\n');
}

export function chatWebUrl(target: ChatWebTarget): string {
  return CHAT_WEB_TARGETS.find((item) => item.id === target)?.url ?? CHAT_WEB_TARGETS[0].url;
}

/** Split a chat reply into up to `limit` non-empty option lines (bullet rewrite). */
export function parseChatWebLines(raw: string, limit = 3): string[] {
  return raw
    .split('\n')
    .map((line) => line.replace(/^[-\d.)*\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, limit);
}
