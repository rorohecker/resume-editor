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

const LIST_MARKER = /^(?:[-*•]|\d+[.)])\s+(.+)$/;
const PREAMBLE =
  /^(?:here(?:'s| are| is)|options?|rewrites?|sure|certainly|of course|below|i'?ve|i'?ll|i can)\b/i;

/** Drop leading chat fluff ("Here are three options:") from pasted replies. */
export function stripChatWebPreamble(raw: string): string {
  const text = raw.trim();
  if (!text) return '';
  // JSON plans should stay intact (organize / agent).
  if (text.startsWith('{') || text.startsWith('[')) return text;
  const lines = text.split('\n');
  let start = 0;
  while (start < lines.length) {
    const line = lines[start].trim();
    if (!line || PREAMBLE.test(line)) {
      start += 1;
      continue;
    }
    break;
  }
  const cleaned = lines.slice(start).join('\n').trim();
  return cleaned || text;
}

/**
 * Split a chat reply into up to `limit` option lines (bullet rewrite).
 * Prefers numbered/bulleted lines so chat preambles are not treated as option #1.
 * Does not strip 4-digit years from the start of a bullet.
 */
export function parseChatWebLines(raw: string, limit = 3): string[] {
  const lines = stripChatWebPreamble(raw)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const marked = lines
    .map((line) => {
      const match = line.match(LIST_MARKER);
      return match ? match[1].trim() : null;
    })
    .filter((line): line is string => Boolean(line));

  if (marked.length >= Math.min(2, limit)) {
    return marked.slice(0, limit);
  }

  return lines
    .map((line) => {
      const match = line.match(LIST_MARKER);
      return (match ? match[1] : line).trim();
    })
    .filter(Boolean)
    .slice(0, limit);
}
