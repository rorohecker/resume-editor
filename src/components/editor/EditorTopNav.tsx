import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  FileText,
  Undo2,
  Redo2,
  History,
  Download,
  Upload,
  Sparkles,
  Lightbulb,
  ChevronDown,
  PanelLeftOpen,
  Library,
  Wand2,
} from 'lucide-react';
import { useStore } from '@/store';
import { ChangeTemplateMenu } from './ChangeTemplateMenu';
import { ImportResumeModal } from '@/components/import/ImportResumeModal';
import { SaveSnapshotModal } from './SaveSnapshotModal';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { AccentToggle } from '@/components/shared/AccentToggle';
import { SnapshotRestoreModal } from './SnapshotRestoreModal';
import { MoreActionsMenu } from './MoreActionsMenu';
import { SaveMenu } from './SaveMenu';
import { deleteVersionSnapshot, listVersionSnapshots } from '@/store/persistence';
import { toast } from '@/hooks/useToast';
import { appendImportReference } from '@/utils/importReference';
import { tooltipProps } from '@/components/shared/tooltipProps';
import { AppVersion } from '@/components/shared/AppVersion';

export function EditorTopNav() {
  const { t } = useTranslation();
  const resume = useStore((s) => s.currentResume);
  const past = useStore((s) => s.past);
  const future = useStore((s) => s.future);
  const updateResume = useStore((s) => s.updateCurrentResume);
  const undoResume = useStore((s) => s.undoResume);
  const redoResume = useStore((s) => s.redoResume);
  const saveNow = useStore((s) => s.saveNow);
  const setAiOpen = useStore((s) => s.setAiOpen);
  const setTipsOpen = useStore((s) => s.setTipsOpen);
  const setExportOpen = useStore((s) => s.setExportOpen);
  const setLibraryOpen = useStore((s) => s.setLibraryOpen);
  const setTailorOpen = useStore((s) => s.setTailorOpen);
  const aiOpen = useStore((s) => s.aiOpen);
  const tipsOpen = useStore((s) => s.tipsOpen);
  const importReferenceOpen = useStore((s) => s.importReferenceOpen);
  const importReferenceAvailable = useStore((s) => s.importReferenceAvailable);
  const setImportReferenceOpen = useStore((s) => s.setImportReferenceOpen);

  const [editingName, setEditingName] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [showDesktopChrome, setShowDesktopChrome] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );
  const historyRef = useRef<HTMLDivElement>(null);
  const [restoreCandidate, setRestoreCandidate] = useState<
    ReturnType<typeof listVersionSnapshots>[number] | null
  >(null);
  const snapshots = useMemo(
    () => (resume ? listVersionSnapshots(resume.id) : []),
    [resume, historyVersion],
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setShowDesktopChrome(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!historyOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (historyRef.current && !historyRef.current.contains(event.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHistoryOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [historyOpen]);

  if (!resume) return null;

  return (
    <>
      <header className="relative z-50 flex h-14 flex-shrink-0 items-center justify-between gap-2 border-b border-paper-edge bg-paper px-2 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-ink hover:text-ink-soft"
            aria-label={t('editor.backToGallery')}
            {...tooltipProps(t('editor.backToGallery'), 'start')}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-ink text-paper">
              <FileText size={16} />
            </div>
          </Link>
          <div className="hidden h-6 w-px bg-paper-edge sm:block" />
          <div className="flex min-w-0 items-center gap-1.5">
            {editingName ? (
              <input
                autoFocus
                type="text"
                value={resume.name}
                onChange={(e) => updateResume((current) => ({ ...current, name: e.target.value }))}
                onBlur={() => {
                  saveNow();
                  setEditingName(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setEditingName(false);
                }}
                className="w-40 rounded border border-paper-edge bg-paper px-2 py-1 text-sm font-medium text-ink focus:border-accent focus:outline-none sm:w-48"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="min-w-0 max-w-[9rem] rounded px-2 py-1 text-left text-sm font-medium text-ink hover:bg-paper-tint sm:max-w-[14rem]"
                aria-label={t('editor.rename')}
                {...tooltipProps(t('editor.rename'))}
              >
                <span className="block truncate">{resume.name}</span>
              </button>
            )}
            <SaveMenu />
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            className="icon-btn"
            aria-label={t('editor.undo')}
            {...tooltipProps(`${t('editor.undo')} (Ctrl+Z)`)}
            disabled={past.length === 0}
            onClick={undoResume}
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('editor.redo')}
            {...tooltipProps(`${t('editor.redo')} (Ctrl+Shift+Z)`)}
            disabled={future.length === 0}
            onClick={redoResume}
          >
            <Redo2 size={16} />
          </button>
          <div ref={historyRef} className="relative">
            <button
              type="button"
              className={`icon-btn ${historyOpen ? 'bg-paper-tint text-ink' : ''}`}
              aria-label={t('editor.history')}
              {...tooltipProps(t('editor.history'))}
              aria-expanded={historyOpen}
              onClick={() => setHistoryOpen(!historyOpen)}
            >
              <History size={16} />
              <ChevronDown size={10} className="-ml-1" />
            </button>
            {historyOpen && (
              <div className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-1rem))] rounded-md border border-paper-edge bg-paper p-3 shadow-page">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {t('snapshot.versionHistory')}
                  </h3>
                  <button
                    type="button"
                    className="btn-secondary text-xs"
                    onClick={() => {
                      setHistoryOpen(false);
                      setSnapshotOpen(true);
                    }}
                  >
                    {t('editor.saveSnapshot')}
                  </button>
                </div>
                {snapshots.length === 0 ? (
                  <p className="text-xs text-ink-subtle">{t('snapshot.noSnapshots')}</p>
                ) : (
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {snapshots.map((snapshot) => (
                      <div key={snapshot.id} className="rounded-md border border-paper-edge p-2">
                        <div className="text-sm font-medium text-ink">{snapshot.name}</div>
                        <div className="text-xs text-ink-subtle">
                          {new Date(snapshot.createdAt).toLocaleString()}
                        </div>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            className="btn-secondary text-xs"
                            onClick={() => {
                              setRestoreCandidate(snapshot);
                              setHistoryOpen(false);
                            }}
                          >
                            {t('snapshot.restoreItem')}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost text-xs"
                            onClick={() => {
                              deleteVersionSnapshot(resume.id, snapshot.id);
                              setHistoryVersion((value) => value + 1);
                            }}
                          >
                            {t('common.delete')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mx-1 hidden h-6 w-px bg-paper-edge sm:mx-2 sm:block" />

          <ChangeTemplateMenu />
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="icon-btn hidden sm:inline-flex"
            aria-label={t('editor.importMerge')}
            {...tooltipProps(t('editor.importMergeTip'))}
          >
            <Upload size={16} />
          </button>
          {importReferenceAvailable && (
            <button
              type="button"
              className={`icon-btn ${importReferenceOpen ? 'bg-paper-tint text-ink' : ''}`}
              aria-label={
                importReferenceOpen ? t('importReference.hide') : t('importReference.toggle')
              }
              {...tooltipProps(
                importReferenceOpen ? t('importReference.hide') : t('importReference.toggle'),
              )}
              aria-pressed={importReferenceOpen}
              onClick={() => setImportReferenceOpen(!importReferenceOpen)}
            >
              <PanelLeftOpen size={16} />
            </button>
          )}
          <button
            type="button"
            data-tour="library-button"
            className="icon-btn hidden md:inline-flex"
            aria-label={t('library.title')}
            {...tooltipProps(t('library.tooltip'))}
            onClick={() => setLibraryOpen(true)}
          >
            <Library size={16} />
          </button>
          <button
            type="button"
            data-tour="tailor-button"
            className="icon-btn hidden md:inline-flex"
            aria-label={t('editor.tailorToJob')}
            {...tooltipProps(t('editor.tailorToJobTip'))}
            onClick={() => setTailorOpen(true)}
          >
            <Wand2 size={16} />
          </button>

          <MoreActionsMenu
            onImport={() => setImportOpen(true)}
            onSaveSnapshot={() => setSnapshotOpen(true)}
          />

          <div className="mx-1 hidden h-6 w-px bg-paper-edge sm:mx-2 sm:block" />

          <button
            type="button"
            onClick={() => setTipsOpen(!tipsOpen)}
            className={`icon-btn ${tipsOpen ? 'bg-paper-tint text-ink' : ''}`}
            aria-label={t('editor.tips')}
            {...tooltipProps(t('editor.tipsTip'), 'end')}
            aria-pressed={tipsOpen}
          >
            <Lightbulb size={16} />
          </button>
          <button
            type="button"
            onClick={() => setAiOpen(!aiOpen)}
            className={`icon-btn ${aiOpen ? 'bg-paper-tint text-ink' : ''}`}
            aria-label={t('editor.aiAssistant')}
            {...tooltipProps(t('editor.aiAssistantTip'), 'end')}
            aria-pressed={aiOpen}
          >
            <Sparkles size={16} />
          </button>

          {showDesktopChrome && (
            <>
              <div className="mx-1 hidden h-6 w-px bg-paper-edge md:block" />
              <div className="hidden items-center gap-1 md:flex">
                <AccentToggle compact />
                <ThemeToggle compact />
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="btn-primary ml-1 sm:ml-2"
            aria-label={t('editor.export')}
            {...tooltipProps(t('editor.exportTip'), 'end')}
          >
            <Download size={14} />
            <span className="hidden sm:inline">{t('editor.export')}</span>
          </button>
          <AppVersion className="ml-1 hidden lg:inline sm:ml-2" />
        </div>
      </header>
      <ImportResumeModal
        open={importOpen}
        mode="merge"
        onClose={() => setImportOpen(false)}
        onImported={async (imported, _mode, meta) => {
          updateResume((current) => ({
            ...current,
            sections: [
              ...current.sections,
              ...imported.sections.map((section, index) => ({
                ...section,
                id: `${section.id}-${Date.now().toString(36)}-${index}`,
                title: t('editor.importedSectionTitle', { title: section.title }),
                order: current.sections.length + index,
              })),
            ],
          }));
          if (meta?.sourceText.trim()) {
            try {
              await appendImportReference(
                resume.id,
                meta.sourceText,
                meta.sourceName,
                meta.original,
              );
              useStore.getState().bumpImportReference();
            } catch {
              toast(t('importReference.saveFailed'), { tone: 'danger' });
            }
          }
          toast(t('editor.importedSections', { count: imported.sections.length }), {
            tone: 'success',
          });
        }}
      />
      <SaveSnapshotModal
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        onSaved={() => {
          saveNow();
          setHistoryVersion((value) => value + 1);
        }}
      />
      <SnapshotRestoreModal
        open={Boolean(restoreCandidate)}
        current={resume}
        snapshot={restoreCandidate}
        onClose={() => setRestoreCandidate(null)}
        onConfirm={(snapshot) => {
          updateResume(() => ({
            ...snapshot.resume,
            id: resume.id,
            updatedAt: new Date().toISOString(),
          }));
          setRestoreCandidate(null);
          toast(t('snapshot.restored', { name: snapshot.name }), { tone: 'success' });
        }}
      />
    </>
  );
}
