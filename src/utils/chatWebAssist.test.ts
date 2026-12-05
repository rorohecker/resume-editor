import { describe, expect, it } from 'vitest';
import {
  CHAT_WEB_TARGETS,
  chatWebUrl,
  parseChatWebLines,
  wrapChatWebPrompt,
} from '@/utils/chatWebAssist';

describe('chatWebAssist', () => {
  it('wraps prompts with a resume-app preamble', () => {
    const packed = wrapChatWebPrompt('Rewrite this bullet.', 'bullet rewrite');
    expect(packed).toContain('bullet rewrite');
    expect(packed).toContain('Rewrite this bullet.');
    expect(packed).toMatch(/valid JSON/i);
  });

  it('exposes Claude, ChatGPT, and Gemini web targets', () => {
    expect(CHAT_WEB_TARGETS.map((t) => t.id)).toEqual(['claude', 'chatgpt', 'gemini']);
    expect(chatWebUrl('claude')).toContain('claude.ai');
    expect(chatWebUrl('chatgpt')).toContain('chatgpt.com');
    expect(chatWebUrl('gemini')).toContain('gemini.google.com');
  });

  it('parses numbered or bulleted reply lines', () => {
    expect(
      parseChatWebLines(`1. Built dashboards
- Shipped features
* Led a team`),
    ).toEqual(['Built dashboards', 'Shipped features', 'Led a team']);
  });
});
