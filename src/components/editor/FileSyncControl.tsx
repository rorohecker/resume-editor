import { FolderSync } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFileSync } from '@/hooks/useFileSync';
import { tooltipProps } from '@/components/shared/tooltipProps';

/**
 * Compact icon control for disk auto-save. Prefer SaveMenu in the editor
 * chrome; this remains for any surfaces that still want a standalone toggle.
 */
export function FileSyncControl() {
  const { t } = useTranslation();
  const { state, enable, regrant, disable } = useFileSync();

  if (state.kind === 'unsupported') return null;

  if (state.kind === 'inactive') {
    return (
      <button
        type="button"
        onClick={() => void enable()}
        className="icon-btn"
        aria-label={t('editor.fileSyncOff')}
        {...tooltipProps(t('editor.fileSyncOff'))}
      >
        <FolderSync size={16} />
      </button>
    );
  }

  if (state.kind === 'needs-permission') {
    return (
      <button
        type="button"
        onClick={() => void regrant()}
        className="icon-btn bg-warn/10 text-warn"
        aria-label={t('editor.fileSyncResume', { name: state.name })}
        {...tooltipProps(t('editor.fileSyncResume', { name: state.name }))}
      >
        <FolderSync size={16} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void disable()}
      className="icon-btn bg-paper-tint text-ink"
      aria-label={t('editor.fileSyncOn', { name: state.name })}
      {...tooltipProps(t('editor.fileSyncOn', { name: state.name }))}
      aria-pressed
    >
      <FolderSync size={16} />
    </button>
  );
}
