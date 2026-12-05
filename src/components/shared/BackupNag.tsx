import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isHydrated,
  listResumes,
  onHydrated,
} from '@/store/persistence';
import { backupIsStale, lastBackupAt } from '@/utils/updateCheck';
import { isFileSystemAccessSupported } from '@/utils/fileSync';
import { downloadFullBackup } from '@/utils/downloadBackup';
import { toast } from '@/hooks/useToast';

/**
 * Soft reminder that a durable file copy is optional insurance — IndexedDB
 * already autosaves. Prefer disk auto-save when the browser supports it;
 * otherwise offer a one-shot JSON download.
 */
export function BackupNag() {
  const { t } = useTranslation();
  const fired = useRef(false);

  useEffect(() => {
    const run = () => {
      if (fired.current) return;
      const resumes = listResumes();
      if (resumes.length === 0) return;
      const neverBackedUp = lastBackupAt() === null;
      if (neverBackedUp && resumes.length === 1 && resumes[0].sections.every((s) => s.entries.length <= 1)) {
        return;
      }
      if (!backupIsStale()) return;
      fired.current = true;

      const canFileSync = isFileSystemAccessSupported();
      toast(t('editor.backupNagBody'), {
        tone: 'info',
        ttl: 0,
        action: {
          label: canFileSync ? t('editor.fileSyncEnable') : t('editor.backupNow'),
          onClick: () => {
            if (canFileSync) {
              // Open the save menu path by focusing the first SaveMenu trigger if present;
              // fall back to a download so the action always does something useful.
              const saveTrigger = document.querySelector<HTMLButtonElement>(
                'button[aria-label="' + t('editor.saveMenu') + '"]',
              );
              if (saveTrigger) {
                saveTrigger.click();
                return;
              }
            }
            void downloadFullBackup().then(() => {
              toast(t('editor.backupSaved'), { tone: 'success', ttl: 1800 });
            });
          },
        },
      });
    };

    if (isHydrated()) {
      run();
    } else {
      return onHydrated(run);
    }
  }, [t]);

  return null;
}
