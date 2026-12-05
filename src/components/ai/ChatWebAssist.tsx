import { useEffect, useState } from 'react';
import { Copy, ExternalLink, MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  CHAT_WEB_TARGETS,
  chatWebUrl,
  wrapChatWebPrompt,
  type ChatWebTarget,
} from '@/utils/chatWebAssist';
import { copyToClipboard } from '@/utils/clipboard';
import { toast } from '@/hooks/useToast';

type ChatWebAssistProps = {
  /** Raw feature prompt (guides already applied by the caller). */
  prompt: string;
  /** Short label for the wrap header, e.g. "bullet rewrite". */
  featureHint?: string;
  /** Disable when inputs are incomplete. */
  disabled?: boolean;
  /**
   * Called with the cleaned reply when the user applies a paste-back.
   * Return `false` to keep the textarea (e.g. parse failure).
   */
  onApply: (reply: string) => boolean | void;
  /** Start expanded (useful when no API key is configured). */
  defaultOpen?: boolean;
};

/**
 * Copy-prompt / paste-reply bridge for Claude.ai, ChatGPT, and Gemini web apps.
 * Lets Free / Pro / Plus chat subscribers use AI features without API credits.
 */
export function ChatWebAssist({
  prompt,
  featureHint,
  disabled,
  onApply,
  defaultOpen = false,
}: ChatWebAssistProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  const [reply, setReply] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  const packed = wrapChatWebPrompt(prompt, featureHint);
  const ready = Boolean(prompt.trim()) && !disabled;

  const copyPrompt = async (): Promise<boolean> => {
    if (!ready) return false;
    const ok = await copyToClipboard(packed);
    if (!ok) {
      toast(t('editor.copyFailed', { defaultValue: 'Could not copy to clipboard' }), {
        tone: 'danger',
      });
      return false;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
    toast(t('ai.chatWebCopied'), { tone: 'success', ttl: 1800 });
    return true;
  };

  const openTarget = async (target: ChatWebTarget) => {
    if (!ready) return;
    const ok = await copyPrompt();
    if (!ok) return;
    window.open(chatWebUrl(target), '_blank', 'noopener,noreferrer');
  };

  const apply = () => {
    const text = reply.trim();
    if (!text) {
      toast(t('ai.chatWebEmpty'), { tone: 'warn', ttl: 2000 });
      return;
    }
    const keep = onApply(text) === false;
    if (!keep) setReply('');
  };

  return (
    <div className="rounded-md border border-dashed border-paper-edge bg-paper-tint/60">
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <MessageSquare size={14} className="flex-shrink-0 text-accent" />
        <span className="flex-1">{t('ai.chatWebTitle')}</span>
        <span className="text-[10px] font-normal uppercase tracking-wide text-ink-subtle">
          {open ? t('ai.chatWebCollapse') : t('ai.chatWebExpand')}
        </span>
      </button>

      {open && (
        <div className="space-y-2 border-t border-paper-edge px-3 py-3">
          <p className="text-[11px] leading-snug text-ink-muted">{t('ai.chatWebHint')}</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className="btn-secondary text-xs"
              disabled={!ready}
              onClick={() => void copyPrompt()}
            >
              <Copy size={13} />
              {copied ? t('common.copied') : t('ai.chatWebCopy')}
            </button>
            {CHAT_WEB_TARGETS.map((target) => (
              <button
                key={target.id}
                type="button"
                className="btn-ghost text-xs"
                disabled={!ready}
                onClick={() => void openTarget(target.id)}
              >
                <ExternalLink size={13} />
                {t('ai.chatWebOpen', { name: target.label })}
              </button>
            ))}
          </div>
          <label className="block text-[11px] text-ink-muted">
            <span className="mb-1 block">{t('ai.chatWebPasteLabel')}</span>
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t('ai.chatWebPastePlaceholder')}
              className="input min-h-24 resize-y text-xs"
              spellCheck
              disabled={!ready}
            />
          </label>
          <button
            type="button"
            className="btn-primary text-xs"
            disabled={!ready || !reply.trim()}
            onClick={apply}
          >
            {t('ai.chatWebApply')}
          </button>
        </div>
      )}
    </div>
  );
}
