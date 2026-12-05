import { describe, expect, it } from 'vitest';
import {
  CHAT_WEB_TARGETS,
  chatWebUrl,
  parseChatWebLines,
  stripChatWebPreamble,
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

  it('skips chat preambles so option #1 is not fluff', () => {
    expect(
      parseChatWebLines(`Here are three options:
1. Reduced latency by 40% by caching hot paths
2. Cut API cost 25% by batching requests
3. Raised conversion 12% via A/B tests`),
    ).toEqual([
      'Reduced latency by 40% by caching hot paths',
      'Cut API cost 25% by batching requests',
      'Raised conversion 12% via A/B tests',
    ]);
  });

  it('keeps year-leading bullets intact', () => {
    expect(parseChatWebLines('2024 led a 6-person squad shipping payroll')).toEqual([
      '2024 led a 6-person squad shipping payroll',
    ]);
  });

  it('strips summary/cover preambles without touching JSON', () => {
    expect(stripChatWebPreamble("Here's a summary:\nBuilt APIs for finance.")).toBe(
      'Built APIs for finance.',
    );
    expect(stripChatWebPreamble('{"summary":"ok","ops":[]}')).toBe('{"summary":"ok","ops":[]}');
  });
});
