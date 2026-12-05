import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  FileText,
  Undo2,
  Redo2,
  History,
  Download,
  Sparkles,
  Lightbulb,
  PanelLeftOpen,
} from 'lucide-react';
import { useStore } from '@/store';
import { ChangeTemplateMenu } from './ChangeTemplateMenu';
import { ImportResumeModal } from '@/components/import/ImportResumeModal';
import { SaveSnapshotModal } from './SaveSnapshotModal';
import { SnapshotRestoreModal } from './SnapshotRestoreModal';
import { MoreActionsMenu } from './MoreActionsMenu';
import { SaveMenu } from './SaveMenu';
import { deleteVersionSnapshot, listVersionSnapshots } from '@/store/persistence';
import { toast } from '@/hooks/useToast';
import { appendImportReference } from '@/utils/importReference';
import { tooltipProps } from '@/components/shared/tooltipProps';
import { AppVersion } from '@/components/shared/AppVersion';
import { ChromeMenuRoot } from '@/components/shared/ChromeMenuRoot';
import { ChromeDropdownPanel } from '@/components/shared/ChromeDropdownPanel';

type VersionSnapshot = ReturnType<typeof listVersionSnapshots>[number];

/**
 * Three-zone editor chrome: home | title+save | actions.
 * Tooltips portal via TooltipPortal; menus portal via ChromeDropdownPanel.
 */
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
  const aiOpen = useStore((s) => s.aiOpen);
  const tipsOpen = useStore((s) => s.tipsOpen);
  const importReferenceOpen = useStore((s) => s.importReferenceOpen);
  const importReferenceAvailable = useStore((s) => s.importReferenceAvailable);
  const setImportReferenceOpen = useStore((s) => s.setImportReferenceOpen);

  const [editingName, setEditingName] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [restoreCandidate, setRestoreCandidate] = useState<VersionSnapshot | null>(null);
  const snapshots = useMemo(
    () => (resume ? listVersionSnapshots(resume.id) : []),
    [resume, historyVersion],
  );

  if (!resume) return null;

  return (
    <>
      <header className="relative z-50 grid h-14 min-w-0 flex-shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-paper-edge bg-paper px-2 sm:gap-3 sm:px-4">
        {/* Left — home (1fr column keeps the center column page-centered) */}
        <div className="flex min-w-0 items-center justify-start">
          <Link
            to="/"
            className="flex flex-shrink-0 items-center gap-2 text-ink hover:text-ink-soft"
            aria-label={t('editor.backToGallery')}
            {...tooltipProps(t('editor.backToGallery'), 'start')}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-ink text-paper">
              <FileText size={16} />
            </div>
          </Link>
        </div>

        {/* Center — resume identity + autosave */}
        <div className="flex max-w-[min(28rem,70vw)] items-center justify-center gap-2">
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
              className="w-full max-w-[16rem] rounded border border-paper-edge bg-paper px-2 py-1 text-center text-sm font-semibold text-ink focus:border-accent focus:outline-none sm:max-w-[20rem]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="min-w-0 max-w-[12rem] truncate rounded px-2 py-1 text-sm font-semibold text-ink hover:bg-paper-tint sm:max-w-[16rem] md:max-w-[18rem]"
              aria-label={t('editor.rename')}
              {...tooltipProps(
                resume.name ? `${t('editor.rename')}: ${resume.name}` : t('editor.rename'),
              )}
            >
              {resume.name || t('editor.untitled', { defaultValue: 'Untitled resume' })}
            </button>
          )}
          {!editingName && (
            <>
              <span className="hidden h-4 w-px flex-shrink-0 bg-paper-edge sm:block" aria-hidden />
              <SaveMenu />
            </>
          )}
        </div>

        {/* Right — editing + tools + export */}
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1">
          <div className="flex items-center gap-0.5 rounded-md bg-paper-tint/60 p-0.5">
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
            <ChromeMenuRoot>
              {({ open: historyOpen, setOpen: setHistoryOpen }) => (
                <HistoryMenu
                  open={historyOpen}
                  setOpen={setHistoryOpen}
                  snapshots={snapshots}
                  resumeId={resume.id}
                  onSaveSnapshot={() => {
                    setHistoryOpen(false);
                    setSnapshotOpen(true);
                  }}
                  onRestore={(snapshot) => {
                    setRestoreCandidate(snapshot);
                    setHistoryOpen(false);
                  }}
                  onDeleted={() => setHistoryVersion((value) => value + 1)}
                />
              )}
            </ChromeMenuRoot>
          </div>

          <div className="mx-0.5 hidden h-6 w-px bg-paper-edge sm:block" />

          <div className="flex items-center gap-0.5">
            <ChangeTemplateMenu />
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
            <MoreActionsMenu
              onImport={() => setImportOpen(true)}
              onSaveSnapshot={() => setSnapshotOpen(true)}
            />
          </div>

          <div className="mx-0.5 hidden h-6 w-px bg-paper-edge sm:block" />

          <div className="flex items-center gap-0.5">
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
          </div>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="btn-primary ml-1 shrink-0 px-2.5 sm:ml-2 sm:px-3"
            aria-label={t('editor.export')}
            {...tooltipProps(t('editor.exportTip'), 'end')}
          >
            <Download size={14} />
            <span className="hidden sm:inline">{t('editor.export')}</span>
          </button>
          <AppVersion className="ml-1 hidden shrink-0 text-ink-muted xl:inline" />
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

function HistoryMenu({
  open,
  setOpen,
  snapshots,
  resumeId,
  onSaveSnapshot,
  onRestore,
  onDeleted,
}: {
  open: boolean;
  setOpen: (next: boolean) => void;
  snapshots: VersionSnapshot[];
  resumeId: string;
  onSaveSnapshot: () => void;
  onRestore: (snapshot: VersionSnapshot) => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      const panel = document.querySelector('[data-chrome-dropdown="history"]');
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

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        className={`icon-btn ${open ? 'bg-paper-tint text-ink' : ''}`}
        aria-label={t('editor.history')}
        {...(open ? {} : tooltipProps(t('editor.history')))}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <History size={16} />
      </button>
      <ChromeDropdownPanel
        anchorRef={triggerRef}
        open={open}
        width={320}
        className="rounded-md border border-paper-edge bg-paper p-3 shadow-page"
        aria-label={t('snapshot.versionHistory')}
      >
        <div data-chrome-dropdown="history" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {t('snapshot.versionHistory')}
            </h3>
            <button type="button" className="btn-secondary text-xs" onClick={onSaveSnapshot}>
              {t('editor.saveSnapshot')}
            </button>
          </div>
          {snapshots.length === 0 ? (
            <p className="text-xs text-ink-subtle">{t('snapshot.noSnapshots')}</p>
          ) : (
            <div className="max-h-80 space-y-2">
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
                      onClick={() => onRestore(snapshot)}
                    >
                      {t('snapshot.restoreItem')}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => {
                        deleteVersionSnapshot(resumeId, snapshot.id);
                        onDeleted();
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
      </ChromeDropdownPanel>
    </div>
  );
}
