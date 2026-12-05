import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exportAllData } from '@/store/persistence';
import { onResumeSaved } from '@/store';
import {
  clearPersistedHandle,
  ensureWritePermission,
  isFileSystemAccessSupported,
  loadPersistedHandle,
  pickFileForSync,
  writeJsonToHandle,
} from '@/utils/fileSync';
import { recordBackup } from '@/utils/updateCheck';
import { toast } from '@/hooks/useToast';

export type FileSyncState =
  | { kind: 'unsupported' }
  | { kind: 'inactive' }
  | { kind: 'needs-permission'; name: string }
  | { kind: 'active'; name: string };

/**
 * Shared File System Access auto-save. Writes the full IndexedDB dump to a
 * user-chosen JSON file whenever a resume saves. Chromium-only.
 */
export function useFileSync() {
  const { t } = useTranslation();
  const [handle, setHandle] = useState<FileSystemFileHandle | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const writingRef = useRef(false);
  const queuedRef = useRef(false);

  useEffect(() => {
    if (!isFileSystemAccessSupported()) return;
    void loadPersistedHandle().then((h) => {
      if (h) {
        setHandle(h);
        setNeedsPermission(true);
      }
    });
  }, []);

  const flush = useCallback(async () => {
    if (!handle || needsPermission) return;
    if (writingRef.current) {
      queuedRef.current = true;
      return;
    }
    writingRef.current = true;
    try {
      await writeJsonToHandle(handle, await exportAllData());
      recordBackup();
    } catch (err) {
      console.warn('File sync write failed', err);
      toast(t('editor.fileSyncFailed'), { tone: 'warn', ttl: 4000 });
      setHandle(null);
      void clearPersistedHandle();
    } finally {
      writingRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        void flush();
      }
    }
  }, [handle, needsPermission, t]);

  useEffect(() => {
    if (!handle || needsPermission) return;
    return onResumeSaved(() => {
      void flush();
    });
  }, [handle, needsPermission, flush]);

  const enable = useCallback(async () => {
    const picked = await pickFileForSync();
    if (!picked) return false;
    setHandle(picked);
    setNeedsPermission(false);
    try {
      await writeJsonToHandle(picked, await exportAllData());
      recordBackup();
      toast(t('editor.fileSyncEnabled'), { tone: 'success', ttl: 2200 });
      return true;
    } catch {
      toast(t('editor.fileSyncFailed'), { tone: 'warn', ttl: 4000 });
      setHandle(null);
      void clearPersistedHandle();
      return false;
    }
  }, [t]);

  const regrant = useCallback(async () => {
    if (!handle) return false;
    const granted = await ensureWritePermission(handle);
    if (granted) {
      setNeedsPermission(false);
      try {
        await writeJsonToHandle(handle, await exportAllData());
        recordBackup();
      } catch {
        // ignore first-write blip; next resume save will retry
      }
      return true;
    }
    setHandle(null);
    void clearPersistedHandle();
    return false;
  }, [handle]);

  const disable = useCallback(async () => {
    setHandle(null);
    setNeedsPermission(false);
    await clearPersistedHandle();
    toast(t('editor.fileSyncDisabled'), { tone: 'info', ttl: 1800 });
  }, [t]);

  const supported = isFileSystemAccessSupported();
  const state: FileSyncState = !supported
    ? { kind: 'unsupported' }
    : !handle
      ? { kind: 'inactive' }
      : needsPermission
        ? { kind: 'needs-permission', name: handle.name }
        : { kind: 'active', name: handle.name };

  return { state, supported, enable, regrant, disable, flush };
}
