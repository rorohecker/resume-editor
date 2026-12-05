import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, LayoutTemplate } from 'lucide-react';
import { useStore } from '@/store';
import { TEMPLATES } from '@/components/templates/registry';
import type { TemplateId } from '@/types';
import { tooltipProps } from '@/components/shared/tooltipProps';
import { ChromeMenuRoot } from '@/components/shared/ChromeMenuRoot';
import { ChromeDropdownPanel } from '@/components/shared/ChromeDropdownPanel';

export function ChangeTemplateMenu() {
  return (
    <ChromeMenuRoot>
      {({ open, setOpen }) => <ChangeTemplateMenuInner open={open} setOpen={setOpen} />}
    </ChromeMenuRoot>
  );
}

function ChangeTemplateMenuInner({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (next: boolean) => void;
}) {
  const { t } = useTranslation();
  const current = useStore((s) => s.currentResume?.template);
  const changeTemplate = useStore((s) => s.changeTemplate);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      const panel = document.querySelector('[data-chrome-dropdown="template"]');
      if (panel?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, setOpen]);

  if (!current) return null;
  const activeName = TEMPLATES.find((tpl) => tpl.id === current)?.name ?? 'Template';

  const handlePick = (id: TemplateId) => {
    setOpen(false);
    if (id !== current) changeTemplate(id);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        className={`icon-btn ${open ? 'bg-paper-tint text-ink' : ''}`}
        aria-label={`${t('template.changeTemplate')}: ${activeName}`}
        {...(open ? {} : tooltipProps(`${t('template.changeTemplate')}: ${activeName}`))}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <LayoutTemplate size={16} />
      </button>

      <ChromeDropdownPanel
        anchorRef={triggerRef}
        open={open}
        width={288}
        className="rounded-md border border-paper-edge bg-paper shadow-page"
        aria-label={t('template.changeTemplate')}
      >
        <div data-chrome-dropdown="template">
          <div className="border-b border-paper-edge px-3 py-2 text-xs text-ink-subtle">
            {t('template.switchHint')}
          </div>
          <div className="max-h-[min(70vh,24rem)] overflow-y-auto py-1">
            {TEMPLATES.map((tpl) => {
              const active = tpl.id === current;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  role="menuitem"
                  onClick={() => handlePick(tpl.id)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-paper-tint"
                >
                  <span className="mt-0.5 w-4 flex-shrink-0">
                    {active && <Check size={14} className="text-ink" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{tpl.name}</span>
                    <span className="block text-xs text-ink-subtle">{tpl.tagline}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </ChromeDropdownPanel>
    </div>
  );
}
