import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bookmark,
  ChevronDown,
  ClipboardCopy,
  Eye,
  EyeOff,
  FileText,
  GitCompare,
  Keyboard,
  Layers,
  Library,
  ListChecks,
  BookOpen,
  MoreHorizontal,
  Printer,
  Share2,
  StickyNote,
  Upload,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import { useStore } from '@/store';
import { toast } from '@/hooks/useToast';
import { resumeToPlainText } from '@/utils/resumeText';
import { tooltipProps } from '@/components/shared/tooltipProps';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { AccentToggle } from '@/components/shared/AccentToggle';
import { ChromeDropdownPanel } from '@/components/shared/ChromeDropdownPanel';

type MenuItem = {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  active?: boolean;
  /** Tailwind responsive class: hide this row when the same action is in the top bar. */
  navClass?: string;
};

type MenuGroup = {
  id: string;
  label: string;
  items: MenuItem[];
};

// Overflow menu for secondary editor actions. Primary tools (library, tailor,
// save, export) stay in the top bar; everything else lives here.

export function MoreActionsMenu({
  onImport,
  onSaveSnapshot,
}: {
  onImport?: () => void;
  onSaveSnapshot?: () => void;
}) {
  const { t } = useTranslation();
  const setTailorOpen = useStore((s) => s.setTailorOpen);
  const setCompareOpen = useStore((s) => s.setCompareOpen);
  const setBulkEditOpen = useStore((s) => s.setBulkEditOpen);
  const setLibraryOpen = useStore((s) => s.setLibraryOpen);
  const setVariantOpen = useStore((s) => s.setVariantOpen);
  const setShareOpen = useStore((s) => s.setShareOpen);
  const setShortcutsOpen = useStore((s) => s.setShortcutsOpen);
  const setTutorialOpen = useStore((s) => s.setTutorialOpen);
  const stickyNotesOpen = useStore((s) => s.stickyNotesOpen);
  const setStickyNotesOpen = useStore((s) => s.setStickyNotesOpen);
  const pdfPreviewMode = useStore((s) => s.pdfPreviewMode);
  const setPdfPreviewMode = useStore((s) => s.setPdfPreviewMode);
  const anonymized = useStore((s) => s.anonymized);
  const setAnonymized = useStore((s) => s.setAnonymized);

  const [open, setOpen] = useState(false);
  const [bp, setBp] = useState({ sm: false, md: false });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const queries = {
      sm: window.matchMedia('(min-width: 640px)'),
      md: window.matchMedia('(min-width: 768px)'),
    };
    const update = () =>
      setBp({
        sm: queries.sm.matches,
        md: queries.md.matches,
      });
    update();
    for (const mq of Object.values(queries)) mq.addEventListener('change', update);
    return () => {
      for (const mq of Object.values(queries)) mq.removeEventListener('change', update);
    };
  }, []);

  const printResume = () => {
    setOpen(false);
    if (pdfPreviewMode) setPdfPreviewMode(false);
    window.setTimeout(() => window.print(), 200);
  };

  const copyPlainText = async () => {
    setOpen(false);
    const resume = useStore.getState().currentResume;
    if (!resume) return;
    try {
      await navigator.clipboard.writeText(resumeToPlainText(resume));
      toast(t('editor.copiedPlainText', { defaultValue: 'Resume copied as plain text' }), {
        tone: 'success',
        ttl: 1800,
      });
    } catch {
      toast(t('editor.copyFailed', { defaultValue: 'Could not copy to clipboard' }), {
        tone: 'danger',
      });
    }
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      const panel = document.querySelector('[data-chrome-dropdown="more"]');
      if (panel?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const fileItems: MenuItem[] = [];
  if (onImport) {
    fileItems.push({
      label: t('editor.importMerge'),
      icon: Upload,
      navClass: 'sm:hidden',
      onClick: () => {
        setOpen(false);
        onImport();
      },
    });
  }
  if (onSaveSnapshot) {
    fileItems.push({
      label: t('editor.saveSnapshot'),
      icon: Bookmark,
      navClass: 'md:hidden',
      onClick: () => {
        setOpen(false);
        onSaveSnapshot();
      },
    });
  }

  const groups: MenuGroup[] = [
    {
      id: 'files',
      label: t('editor.menuFiles', { defaultValue: 'Files' }),
      items: fileItems,
    },
    {
      id: 'job',
      label: t('editor.menuJobTools', { defaultValue: 'Job tools' }),
      items: [
        {
          label: t('library.title'),
          icon: Library,
          navClass: 'md:hidden',
          onClick: () => {
            setOpen(false);
            setLibraryOpen(true);
          },
        },
        {
          label: t('variant.title'),
          icon: Layers,
          onClick: () => {
            setOpen(false);
            setVariantOpen(true);
          },
        },
        {
          label: t('editor.tailorToJob'),
          icon: Wand2,
          navClass: 'md:hidden',
          onClick: () => {
            setOpen(false);
            setTailorOpen(true);
          },
        },
        {
          label: t('editor.compare'),
          icon: GitCompare,
          onClick: () => {
            setOpen(false);
            setCompareOpen(true);
          },
        },
        {
          label: t('editor.bulkEdit'),
          icon: ListChecks,
          onClick: () => {
            setOpen(false);
            setBulkEditOpen(true);
          },
        },
      ],
    },
    {
      id: 'view',
      label: t('editor.menuView', { defaultValue: 'View & share' }),
      items: [
        {
          label: t('editor.shareLink', { defaultValue: 'Share read-only link' }),
          icon: Share2,
          onClick: () => {
            setOpen(false);
            setShareOpen(true);
          },
        },
        {
          label: t('editor.print', { defaultValue: 'Print resume' }),
          icon: Printer,
          onClick: printResume,
        },
        {
          label: t('editor.copyPlainText', { defaultValue: 'Copy as plain text' }),
          icon: ClipboardCopy,
          onClick: () => void copyPlainText(),
        },
        {
          label: t('stickyNotes.toggle', { defaultValue: 'Sticky notes' }),
          icon: StickyNote,
          active: stickyNotesOpen,
          onClick: () => {
            setOpen(false);
            setStickyNotesOpen(!stickyNotesOpen);
          },
        },
        {
          label: pdfPreviewMode ? t('editor.pdfPreviewOn') : t('editor.pdfPreviewOff'),
          icon: FileText,
          active: pdfPreviewMode,
          onClick: () => {
            setOpen(false);
            setPdfPreviewMode(!pdfPreviewMode);
          },
        },
        {
          label: anonymized ? t('editor.anonymizeOn') : t('editor.anonymizeOff'),
          icon: anonymized ? EyeOff : Eye,
          active: anonymized,
          onClick: () => {
            setOpen(false);
            setAnonymized(!anonymized);
          },
        },
      ],
    },
    {
      id: 'help',
      label: t('editor.menuHelp', { defaultValue: 'Help' }),
      items: [
        {
          label: t('tutorial.open'),
          icon: BookOpen,
          onClick: () => {
            setOpen(false);
            setTutorialOpen(true);
          },
        },
        {
          label: t('shortcuts.title', { defaultValue: 'Keyboard shortcuts' }),
          icon: Keyboard,
          onClick: () => {
            setOpen(false);
            setShortcutsOpen(true);
          },
        },
      ],
    },
  ]
    .map((group) => ({
      ...group,
      // Drop items already mirrored in the top bar at this breakpoint so group
      // headers don't sit above an empty list.
      items: group.items.filter((item) => {
        if (!item.navClass) return true;
        if (item.navClass.includes('md:hidden') && bp.md) return false;
        if (item.navClass.includes('sm:hidden') && bp.sm) return false;
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={`icon-btn ${open ? 'bg-paper-tint text-ink' : ''}`}
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('editor.moreActions')}
        {...(open ? {} : tooltipProps(t('editor.moreActions'), 'end', 'top'))}
      >
        <MoreHorizontal size={16} />
        <ChevronDown size={10} className="-ml-1" />
      </button>
      <ChromeDropdownPanel
        anchorRef={ref}
        open={open}
        width={256}
        className="rounded-md border border-paper-edge bg-paper shadow-page"
        aria-label={t('editor.moreActions')}
      >
        <div data-chrome-dropdown="more">
          <div className="max-h-[min(75vh,32rem)] overflow-y-auto overscroll-contain rounded-t-md py-1">
            {groups.map((group, groupIndex) => (
              <div
                key={group.id}
                className={groupIndex > 0 ? 'mt-1 border-t border-paper-edge pt-1' : ''}
              >
                <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                  {group.label}
                </p>
                {group.items.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    onClick={item.onClick}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs active:bg-paper-tint ${
                      item.navClass ?? ''
                    } ${item.active ? 'bg-paper-tint text-ink' : 'text-ink-muted hover:bg-paper-tint'}`}
                  >
                    <item.icon size={14} />
                    <span className="flex-1">{item.label}</span>
                    {item.active && <span className="text-[10px] text-accent">●</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="border-t border-paper-edge px-3 py-2 md:hidden">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
              {t('editor.themeAndAccent', { defaultValue: 'Theme & accent' })}
            </p>
            <div className="flex flex-col gap-2">
              <AccentToggle compact placement="up" />
              <ThemeToggle compact />
            </div>
          </div>
        </div>
      </ChromeDropdownPanel>
    </div>
  );
}
