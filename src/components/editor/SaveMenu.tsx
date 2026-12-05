import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Check,
  ChevronDown,
  CloudOff,
  FolderSync,
  HardDriveDownload,
  Upload,
} from 'lucide-react';
import { onResumeSaved, useStore } from '@/store';
import { importAllData, isFullAppBackup } from '@/store/persistence';
import { useFileSync } from '@/hooks/useFileSync';
import { downloadFullBackup } from '@/utils/downloadBackup';
import { toast } from '@/hooks/useToast';
import { ChromeMenuRoot } from '@/components/shared/ChromeMenuRoot';
import { ChromeDropdownPanel } from '@/components/shared/ChromeDropdownPanel';
import { tooltipProps } from '@/components/shared/tooltipProps';

/**
 * Compact save status + menu. Edits already autosave to IndexedDB; this control
 * makes that obvious and offers optional disk sync / one-shot JSON backup
 * without crowding the top bar with three separate icons.
 */
export function SaveMenu() {
  return (
    <ChromeMenuRoot className="flex min-w-0 items-center">
      {({ open, setOpen }) => <SaveMenuInner open={open} setOpen={setOpen} />}
    </ChromeMenuRoot>
  );
}

function SaveMenuInner({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (next: boolean) => void;
}) {
  const { t } = useTranslation();
  const persistError = useStore((s) => s.persistError);
  const saveNow = useStore((s) => s.saveNow);
  const { state: fileSync, enable, regrant, disable } = useFileSync();
  const [savedHint, setSavedHint] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let timeoutId = 0;
    const unsub = onResumeSaved(() => {
      setSavedHint(true);
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setSavedHint(false), 1600);
    });
    return () => {
      unsub();
      window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      const panel = document.querySelector('[data-chrome-dropdown="save"]');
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

  const restoreBackup = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isFullAppBackup(parsed)) {
        toast(t('landing.restoreInvalid'), { tone: 'warn' });
        return;
      }
      const result = await importAllData(parsed);
      toast(
        result.companies > 0
          ? t('landing.restoreDoneFull', { resumes: result.resumes, companies: result.companies })
          : t('landing.restoreDone', { count: result.resumes }),
        { tone: 'success' },
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : t('landing.restoreFailed'), { tone: 'danger' });
    }
  };

  const statusLabel = persistError
    ? t('editor.saveFailed')
    : savedHint
      ? t('editor.saved')
      : fileSync.kind === 'active'
        ? t('editor.autosaveFileShort', { name: fileSync.name })
        : fileSync.kind === 'needs-permission'
          ? t('editor.fileSyncNeedsClick')
          : t('editor.autosaveBrowser');

  // Prefer muted ink (not subtle) so Autosaved stays readable on dark atmospheres.
  const statusTone = persistError
    ? 'text-danger'
    : savedHint || fileSync.kind === 'active'
      ? 'text-ok'
      : fileSync.kind === 'needs-permission'
        ? 'text-warn'
        : 'text-ink-muted';

  return (
    <div ref={rootRef} className="relative flex min-w-0 items-center">
      <button
        ref={triggerRef}
        type="button"
        className={`inline-flex min-w-0 max-w-[10rem] items-center gap-1 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-paper-tint sm:max-w-[13rem] ${
          open ? 'bg-paper-tint text-ink' : statusTone
        }`}
        data-tour="save-menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('editor.saveMenu')}: ${statusLabel}`}
        {...(open ? {} : tooltipProps(statusLabel))}
        onClick={() => {
          // Always open the menu so backup/restore/file-sync stay reachable
          // even when IndexedDB is failing — those are the recovery paths.
          if (persistError) saveNow();
          if (!open && fileSync.kind === 'needs-permission') {
            void regrant();
          }
          setOpen(!open);
        }}
      >
        {persistError ? (
          <CloudOff size={12} className="flex-shrink-0" />
        ) : savedHint || fileSync.kind === 'active' ? (
          <Check size={12} className="flex-shrink-0 text-ok" />
        ) : fileSync.kind === 'needs-permission' ? (
          <FolderSync size={12} className="flex-shrink-0" />
        ) : (
          <Check size={12} className="flex-shrink-0 opacity-60" />
        )}
        <span className="min-w-0 flex-1 truncate text-left">{statusLabel}</span>
        <ChevronDown size={10} className="flex-shrink-0 opacity-70" />
      </button>

      <ChromeDropdownPanel
        anchorRef={triggerRef}
        open={open}
        width={300}
        className="rounded-md border border-paper-edge bg-paper shadow-page"
        aria-label={t('editor.saveMenu')}
      >
        <div data-chrome-dropdown="save">
          <div className="border-b border-paper-edge px-3 py-2.5">
            <p className="text-xs font-medium text-ink">{t('editor.autosaveTitle')}</p>
            <p className="mt-1 text-[11px] leading-snug text-ink-muted">{t('editor.autosaveBody')}</p>
          </div>

          <div className="py-1">
            {fileSync.kind === 'unsupported' ? null : fileSync.kind === 'inactive' ? (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-ink-muted hover:bg-paper-tint"
                onClick={() => {
                  void enable().then((ok) => {
                    if (ok) setOpen(false);
                  });
                }}
              >
                <FolderSync size={14} className="mt-0.5 flex-shrink-0" />
                <span>
                  <span className="block font-medium text-ink">{t('editor.fileSyncEnable')}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-subtle">
                    {t('editor.fileSyncEnableHint')}
                  </span>
                </span>
              </button>
            ) : fileSync.kind === 'needs-permission' ? (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-warn hover:bg-paper-tint"
                onClick={() => {
                  void regrant().then((ok) => {
                    if (ok) setOpen(false);
                  });
                }}
              >
                <FolderSync size={14} className="mt-0.5 flex-shrink-0" />
                <span>
                  <span className="block font-medium">
                    {t('editor.fileSyncResume', { name: fileSync.name })}
                  </span>
                  <span className="mt-0.5 block text-[11px] opacity-80">
                    {t('editor.fileSyncResumeHint')}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-ink-muted hover:bg-paper-tint"
                onClick={() => {
                  void disable();
                  setOpen(false);
                }}
              >
                <FolderSync size={14} className="mt-0.5 flex-shrink-0 text-ok" />
                <span>
                  <span className="block font-medium text-ink">
                    {t('editor.fileSyncOnShort', { name: fileSync.name })}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink-subtle">
                    {t('editor.fileSyncDisableHint')}
                  </span>
                </span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-ink-muted hover:bg-paper-tint"
              onClick={() => {
                setOpen(false);
                void downloadFullBackup().then(() => {
                  toast(t('editor.backupSaved'), { tone: 'success', ttl: 1800 });
                });
              }}
            >
              <HardDriveDownload size={14} className="mt-0.5 flex-shrink-0" />
              <span>
                <span className="block font-medium text-ink">{t('editor.backupNow')}</span>
                <span className="mt-0.5 block text-[11px] text-ink-subtle">
                  {t('editor.backupNowHint')}
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink-muted hover:bg-paper-tint"
              onClick={() => restoreInputRef.current?.click()}
            >
              <Upload size={14} className="flex-shrink-0" />
              <span className="font-medium text-ink">{t('landing.restoreBackup')}</span>
            </button>
          </div>
        </div>
      </ChromeDropdownPanel>

      <input
        ref={restoreInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          setOpen(false);
          if (file) void restoreBackup(file);
        }}
      />
    </div>
  );
}
