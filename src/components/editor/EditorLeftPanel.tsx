import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react';
import { FOCUS_HEADER_ID, useStore } from '@/store';
import { toast } from '@/hooks/useToast';
import { RichBulletEditor } from './LazyRichBulletEditor';
import { SortableList } from '@/components/shared/Sortable';
import { SectionStyleOverridesPanel } from './SectionStyleOverrides';
import { ApplicationEditor } from '@/components/jobs/ApplicationEditor';
import {
  analyzeSingleBullet,
  findWeakPhrasesInText,
  replaceWeakPhrase,
  shortenBullet,
} from '@/utils/aiAssist';
import { isFallbackPdfFont } from '@/utils/pdfFonts';
import { sampleEntryForSection } from './sectionSamples';
import type {
  Bullet,
  BulletGlyph,
  ContactField,
  ContactFieldType,
  DateFormat,
  Entry,
  FontFamily,
  Resume,
  RuleVariant,
  RuleWeight,
  Section,
  SectionLayout,
  SectionType,
  SeparatorStyle,
  TemplateId,
} from '@/types';
import { iconForContactType } from '@/utils/contactIcon';
import { makeId } from '@/utils/id';
import { SUMMARY_PRESETS } from '@/utils/summaryPresets';
import { contrastRatio, estimatePageStats, isDarkProfessionalColor } from '@/utils/styleChecks';
import { applySpacingFix, checkSpacing } from '@/utils/spacingCheck';
import { headerAlignFor } from '@/utils/templateFeatures';

type ResumeUpdater = (
  updater: (resume: Resume) => Resume,
  options?: { historyKey?: string },
) => void;

const CONTACT_TYPES: ContactFieldType[] = [
  'email',
  'phone',
  'linkedin',
  'github',
  'website',
  'location',
  'twitter',
  'custom',
];

const SECTION_TYPES: SectionType[] = [
  'experience',
  'education',
  'study-abroad',
  'projects',
  'skills',
  'leadership',
  'research',
  'awards',
  'certifications',
  'publications',
  'summary',
  'custom',
  'page-break',
];

const QUICK_SECTION_TYPES: SectionType[] = [
  'summary',
  'education',
  'experience',
  'projects',
  'skills',
  'leadership',
  'study-abroad',
];

// Common UT McCombs majors / tracks. Used by the McCombs-track select on
// Education entries. Picking one auto-fills the Major field.
export const MCCOMBS_TRACKS: { value: string; label: string; major: string }[] = [
  { value: 'undeclared', label: 'Undeclared Business', major: 'Undeclared Business' },
  { value: 'accounting', label: 'Accounting', major: 'Accounting' },
  { value: 'business-analytics', label: 'Business Analytics', major: 'Business Analytics' },
  { value: 'canfield-honors', label: 'Canfield Business Honors Program', major: 'Canfield Business Honors Program' },
  { value: 'finance', label: 'Finance', major: 'Finance' },
  { value: 'impa', label: 'Integrated MPA', major: 'Integrated MPA' },
  { value: 'international-business', label: 'International Business (Skills Track)', major: 'International Business' },
  { value: 'management', label: 'Management', major: 'Management' },
  { value: 'mis', label: 'Management Information Systems', major: 'Management Information Systems' },
  { value: 'marketing', label: 'Marketing', major: 'Marketing' },
  { value: 'supply-chain', label: 'Supply Chain Management', major: 'Supply Chain Management' },
];

// Common degree title suggestions. Datalist on the Degree input so users can
// type either the short form (BBA) or the long form (Bachelor of Business
// Administration) without guessing the convention.
const DEGREE_SUGGESTIONS = [
  'BBA',
  'Bachelor of Business Administration',
  'BSE',
  'Bachelor of Science in Engineering',
  'BS',
  'Bachelor of Science',
  'BSBA',
  'BA',
  'Bachelor of Arts',
  'BFA',
  'Bachelor of Fine Arts',
  'MBA',
  'Master of Business Administration',
  'MS',
  'Master of Science',
  'MA',
  'Master of Arts',
  'MFA',
  'MPA',
  'JD',
  'MD',
  'PhD',
];

const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: 'month-year', label: 'editor.dateFormatMonthYear' },
  { value: 'numeric', label: 'editor.dateFormatNumeric' },
  { value: 'season-year', label: 'editor.dateFormatSeasonYear' },
  { value: 'year-only', label: 'editor.dateFormatYearOnly' },
];

const SEPARATORS: { value: SeparatorStyle; label: string }[] = [
  { value: '|', label: 'editor.pipe' },
  { value: 'dot', label: 'editor.dot' },
  { value: 'dash', label: 'editor.dash' },
];

const FONTS: FontFamily[] = [
  'EB Garamond',
  'Georgia',
  'Times New Roman',
  'Lato',
  'Inter',
  'Carlito',
  'Source Serif 4',
  'Source Sans 3',
  'Nimbus Sans',
  'Latin Modern Roman',
];

function fontPreviewStack(font: FontFamily): string {
  const stacks: Record<FontFamily, string> = {
    'EB Garamond': '"EB Garamond", Garamond, Georgia, serif',
    Georgia: 'Georgia, serif',
    'Times New Roman': '"Times New Roman", Times, serif',
    Lato: 'Lato, Arial, sans-serif',
    Inter: 'Inter, Arial, sans-serif',
    Carlito: 'Carlito, Calibri, Arial, sans-serif',
    'Source Serif 4': '"Source Serif 4", Georgia, serif',
    'Source Sans 3': '"Source Sans 3", Arial, sans-serif',
    'Nimbus Sans': '"Nimbus Sans", Helvetica, Arial, sans-serif',
    'Latin Modern Roman': '"Latin Modern Roman", Georgia, serif',
  };
  return stacks[font];
}

const COLOR_THEMES = [
  { name: 'editor.themeClassicBlack', nameColor: '#000000', rule: '#000000', accent: '#111111', body: '#000000' },
  { name: 'editor.themeNavyProfessional', nameColor: '#111827', rule: '#1e3a8a', accent: '#1d4ed8', body: '#111111' },
  { name: 'editor.themeForestGreen', nameColor: '#111827', rule: '#166534', accent: '#166534', body: '#111111' },
  { name: 'editor.themeBurgundy', nameColor: '#111827', rule: '#7f1d1d', accent: '#991b1b', body: '#111111' },
  { name: 'editor.themeSlateGray', nameColor: '#111827', rule: '#475569', accent: '#334155', body: '#111111' },
];

const RULE_VARIANTS: { value: RuleVariant; label: string }[] = [
  { value: 'full', label: 'editor.ruleFull' },
  { value: 'partial', label: 'editor.rulePartial' },
  { value: 'none', label: 'editor.ruleNone' },
  { value: 'double', label: 'editor.ruleDouble' },
  { value: 'thick', label: 'editor.ruleThick' },
];

const RULE_WEIGHTS: RuleWeight[] = [0.5, 1, 1.5];

export function EditorLeftPanel() {
  const { t } = useTranslation();
  const resume = useStore((s) => s.currentResume);
  const updateCurrentResume = useStore((s) => s.updateCurrentResume);
  const [newSectionType, setNewSectionType] = useState<SectionType>('experience');

  const sections = resume ? [...resume.sections].sort((a, b) => a.order - b.order) : [];

  if (!resume) return null;

  const addSection = (type = newSectionType) => {
    updateCurrentResume((current) => ({
      ...current,
      sections: [
        ...current.sections,
        createSection(type, current.sections.length, t),
      ],
    }));
  };

  const quickAddOrFocus = (type: SectionType) => {
    const existing = sections.find((section) => section.type === type);
    if (existing) {
      useStore.getState().focusSection(existing.id);
      return;
    }
    addSection(type);
  };

  const reorderSections = (nextOrder: Section[]) => {
    updateCurrentResume((current) => ({
      ...current,
      sections: nextOrder.map((section, order) => {
        const original = current.sections.find((s) => s.id === section.id);
        return { ...(original ?? section), order };
      }),
    }));
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-paper-tint">
      <div className="shrink-0 border-b border-paper-edge bg-paper px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">{t('editor.sections')}</h2>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2">
            <select
              value={newSectionType}
              onChange={(e) => setNewSectionType(e.target.value as SectionType)}
              className="min-w-0 max-w-[9.5rem] flex-1 rounded-md border border-paper-edge bg-paper px-2 py-1 text-xs text-ink focus:border-accent focus:outline-none sm:max-w-[11rem] sm:flex-none sm:w-32"
              aria-label={t('editor.sectionType')}
            >
              {SECTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {sectionTypeLabel(type, t)}
                </option>
              ))}
            </select>
            <button type="button" className="btn-secondary shrink-0 text-xs" onClick={() => addSection()}>
              <Plus size={14} />
              {t('editor.addSection')}
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1 sm:mt-3 sm:gap-1.5">
          <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-subtle sm:mr-1 sm:text-[11px]">
            {t('editor.quickAdd')}
          </span>
          {QUICK_SECTION_TYPES.map((type) => {
            const exists = sections.some((section) => section.type === type);
            const label = sectionTypeLabel(type, t);
            return (
              <span
                key={type}
                className="inline-flex overflow-hidden rounded-md border border-paper-edge bg-paper"
              >
                <button
                  type="button"
                  className="px-1.5 py-1 text-[10px] font-medium text-ink-muted hover:bg-paper-tint hover:text-ink sm:px-2 sm:text-[11px]"
                  onClick={() => quickAddOrFocus(type)}
                  title={
                    exists
                      ? t('editor.jumpToSection', {
                          title: label,
                          defaultValue: 'Jump to {{title}}',
                        })
                      : t('editor.addSectionType', {
                          title: label,
                          defaultValue: 'Add {{title}}',
                        })
                  }
                >
                  {label}
                </button>
                {exists && (
                  <button
                    type="button"
                    className="border-l border-paper-edge px-1.5 py-1 text-ink-muted hover:bg-paper-tint hover:text-ink"
                    onClick={() => addSection(type)}
                    title={t('editor.addAnotherSection', {
                      title: label,
                      defaultValue: 'Add another {{title}} section',
                    })}
                    aria-label={t('editor.addAnotherSection', {
                      title: label,
                      defaultValue: 'Add another {{title}} section',
                    })}
                  >
                    <Plus size={11} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
        {sections.length > 8 && (
          <InlineWarning>
            {t('editor.tooManySections', { count: sections.length })}
          </InlineWarning>
        )}

        <nav
            className="mt-2.5 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:thin]"
            aria-label={t('editor.sectionOutline', { defaultValue: 'Jump to section' })}
          >
            <button
              type="button"
              className="shrink-0 rounded-md border border-paper-edge bg-paper px-2 py-1 text-[10px] font-medium text-ink-muted hover:bg-paper-tint hover:text-ink"
              onClick={() => useStore.getState().focusSection(FOCUS_HEADER_ID)}
              title={t('editor.headerContact')}
            >
              {t('editor.headerShort', { defaultValue: 'Header' })}
            </button>
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-medium hover:bg-paper-tint hover:text-ink ${
                  section.visible
                    ? 'border-paper-edge bg-paper text-ink-muted'
                    : 'border-dashed border-paper-edge bg-transparent text-ink-subtle'
                }`}
                onClick={() => useStore.getState().focusSection(section.id)}
                title={
                  section.visible
                    ? section.title || t('editor.untitledSection')
                    : t('editor.hiddenSection', {
                        title: section.title || t('editor.untitledSection'),
                        defaultValue: '{{title}} (hidden)',
                      })
                }
              >
                {(section.title || t('editor.untitledSection')).slice(0, 18)}
                {(section.title || '').length > 18 ? '…' : ''}
              </button>
            ))}
          </nav>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 sm:px-3 sm:py-3">
        <div className="flex flex-col gap-2">
          <ApplicationEditor
            resume={resume}
            onChange={(application) =>
              updateCurrentResume((r) => ({ ...r, application }))
            }
          />
          <HeaderEditor resume={resume} updateResume={updateCurrentResume} />
          <DateAlignmentControls resume={resume} updateResume={updateCurrentResume} />
          <AppearanceControls resume={resume} updateResume={updateCurrentResume} />

          <SortableList
            dndId="editor-sections"
            items={sections}
            onReorder={reorderSections}
            className="flex flex-col gap-2"
            data-tour="sortable"
          >
            {(section, dragHandle) => (
              <SectionEditor
                section={section}
                updateResume={updateCurrentResume}
                dragHandle={dragHandle}
              />
            )}
          </SortableList>
        </div>
      </div>
    </div>
  );
}

function HeaderEditor({
  resume,
  updateResume,
}: {
  resume: Resume;
  updateResume: ResumeUpdater;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const focusedSectionId = useStore((s) => s.focusedSectionId);
  const focusedContactId = useStore((s) => s.focusedContactId);
  const focusedSectionToken = useStore((s) => s.focusedSectionToken);
  const fields = [...resume.header.contactFields].sort((a, b) => a.order - b.order);
  const canAdd = fields.length < 7;

  // Preview click on name/contact expands and scrolls to this accordion.
  useEffect(() => {
    if (focusedSectionId !== FOCUS_HEADER_ID) {
      if (focusedSectionId) setOpen(false);
      return;
    }
    setOpen(true);
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const root = containerRef.current;
      if (!root) return;
      const contactEl =
        focusedContactId != null
          ? root.querySelector<HTMLElement>(
              `[data-contact-id="${escapeCssAttr(focusedContactId)}"]`,
            )
          : null;
      const target = contactEl ?? root;
      const scrollParent = findScrollParent(root);
      if (!scrollParent) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        const parentTop = scrollParent.getBoundingClientRect().top;
        const targetTop = target.getBoundingClientRect().top;
        scrollParent.scrollTo({
          top: scrollParent.scrollTop + (targetTop - parentTop),
          behavior: 'smooth',
        });
      }
      if (contactEl) {
        const valueInput = contactEl.querySelector<HTMLInputElement>('input[type="text"], input:not([type])');
        valueInput?.focus({ preventScroll: true });
      } else {
        const nameInput = root.querySelector<HTMLInputElement>('input');
        nameInput?.focus({ preventScroll: true });
      }
    }, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [focusedSectionId, focusedContactId, focusedSectionToken]);

  const updateHeader = (patch: Partial<Resume['header']>, historyKey?: string) => {
    updateResume(
      (current) => ({
        ...current,
        header: { ...current.header, ...patch },
      }),
      historyKey ? { historyKey } : undefined,
    );
  };

  const updateField = (id: string, patch: Partial<ContactField>, historyKey?: string) => {
    updateHeader(
      {
        contactFields: fields.map((field) =>
          field.id === id ? { ...field, ...patch } : field,
        ),
      },
      historyKey,
    );
  };

  const addField = () => {
    if (!canAdd) return;
    const type: ContactFieldType = nextContactType(fields);
    updateHeader({
      contactFields: [
        ...fields,
        {
          id: makeId(),
          type,
          value: '',
          label: contactTypeLabel(type, t),
          visible: true,
          order: fields.length,
        },
      ],
    });
  };

  const removeField = (id: string) => {
    updateHeader({
      contactFields: fields
        .filter((field) => field.id !== id)
        .map((field, order) => ({ ...field, order })),
    });
  };

  const reorderContacts = (next: ContactField[]) => {
    updateHeader({
      contactFields: next.map((field, order) => ({ ...field, order })),
    });
  };

  return (
    <div ref={containerRef} data-section-id={FOCUS_HEADER_ID}>
    <AccordionShell
      title={t('editor.headerContact')}
      open={open}
      onOpenChange={setOpen}
      forceStickyToken={focusedSectionId === FOCUS_HEADER_ID ? focusedSectionToken : 0}
      leading={<div className="h-6 w-6" />}
    >
      <div className="space-y-4">
        <Field label={t('editor.name')}>
          <input
            value={resume.header.name}
            onChange={(e) => updateHeader({ name: e.target.value })}
            placeholder={t('preview.yourName')}
            className="input"
          />
        </Field>

        <Field label={t('editor.nameSize', { size: resume.styles.fontSize.name })}>
          <input
            type="range"
            min={18}
            max={36}
            value={resume.styles.fontSize.name}
            onChange={(e) =>
              updateResume((current) => ({
                ...current,
                styles: {
                  ...current.styles,
                  fontSize: {
                    ...current.styles.fontSize,
                    name: Number(e.target.value),
                  },
                },
              }))
            }
            className="w-full accent-ink"
          />
        </Field>

        <Field label={t('editor.nameAlignment')}>
          <SegmentedToggle
            value={headerAlignFor(resume)}
            options={[
              { value: 'left', label: t('editor.nameAlignLeft') },
              { value: 'center', label: t('editor.nameAlignCenter') },
            ]}
            onChange={(value) =>
              updateResume((current) => ({
                ...current,
                styles: {
                  ...current.styles,
                  headerAlign: value as 'left' | 'center',
                },
              }))
            }
          />
        </Field>

        <Field label={t('editor.contactSeparator')}>
          <select
            value={resume.header.separatorStyle}
            onChange={(e) => updateHeader({ separatorStyle: e.target.value as SeparatorStyle })}
            className="input"
          >
            {SEPARATORS.map((separator) => (
              <option key={separator.value} value={separator.value}>
                {t(separator.label)}
              </option>
            ))}
          </select>
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {t('editor.contactFields')}
            </h4>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={addField}
              disabled={!canAdd}
              title={canAdd ? t('editor.addContact') : t('editor.maxContactsReached')}
            >
              <Plus size={14} />
              {t('editor.addContact')}
            </button>
          </div>

          {!canAdd && <InlineWarning>{t('editor.maxContactsReached')}</InlineWarning>}

          <SortableList
            dndId="editor-contacts"
            items={fields}
            onReorder={reorderContacts}
            className="space-y-2"
          >
            {(field, dragHandle) => (
              <ContactFieldEditor
                field={field}
                onUpdate={(patch) => updateField(field.id, patch)}
                onRemove={() => removeField(field.id)}
                dragHandle={dragHandle}
              />
            )}
          </SortableList>
        </div>
      </div>
    </AccordionShell>
    </div>
  );
}

function ContactFieldEditor({
  field,
  onUpdate,
  onRemove,
  dragHandle,
}: {
  field: ContactField;
  onUpdate: (patch: Partial<ContactField>) => void;
  onRemove: () => void;
  dragHandle: ReactNode;
}) {
  const { t } = useTranslation();
  const Icon = iconForContactType(field.type);
  const warning = contactWarning(field, t);

  return (
    <div
      data-contact-id={field.id}
      className="rounded-md border border-paper-edge bg-paper px-3 py-3"
    >
      <div className="flex items-center gap-2">
        {dragHandle}
        <Icon size={16} className="text-ink-muted" />
        <select
          value={field.type}
          onChange={(e) => {
            const type = e.target.value as ContactFieldType;
            onUpdate({ type, label: contactTypeLabel(type, t) });
          }}
          className="input h-8 flex-1 text-xs"
          aria-label={t('editor.contactFieldType')}
        >
          {CONTACT_TYPES.map((type) => (
            <option key={type} value={type}>
              {contactTypeLabel(type, t)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="icon-btn h-7 w-7"
          onClick={() => onUpdate({ visible: !field.visible })}
          title={field.visible ? t('editor.hide') : t('editor.show')}
          aria-pressed={field.visible}
        >
          {field.visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <button type="button" className="icon-btn h-7 w-7" onClick={onRemove} title={t('common.remove')}>
          <Trash2 size={14} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          value={field.label}
          onChange={(e) => onUpdate({ label: e.target.value })}
          placeholder={t('common.label')}
          className="input text-xs"
          spellCheck={false}
        />
        <input
          value={field.value}
          onChange={(e) => onUpdate({ value: e.target.value })}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (
              v &&
              (field.type === 'linkedin' ||
                field.type === 'github' ||
                field.type === 'website' ||
                field.type === 'custom') &&
              !/^https?:\/\//i.test(v) &&
              /\.[a-z]{2,}/i.test(v)
            ) {
              onUpdate({ value: `https://${v}` });
            }
          }}
          placeholder={contactPlaceholder(field.type, t)}
          className="input text-xs"
          spellCheck={false}
          type={field.type === 'email' ? 'email' : 'text'}
          inputMode={field.type === 'phone' ? 'tel' : undefined}
        />
      </div>
      {warning && <InlineWarning>{warning}</InlineWarning>}
    </div>
  );
}

function DateAlignmentControls({
  resume,
  updateResume,
}: {
  resume: Resume;
  updateResume: ResumeUpdater;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <AccordionShell
      title={t('editor.dateAlignment')}
      open={open}
      onOpenChange={setOpen}
      leading={<div className="h-6 w-6" />}
    >
      <Field label={t('editor.dateFormat')}>
        <select
          value={resume.styles.dateFormat}
          onChange={(e) =>
            updateResume((current) => ({
              ...current,
              styles: {
                ...current.styles,
                dateFormat: e.target.value as DateFormat,
              },
            }))
          }
          className="input"
        >
          {DATE_FORMATS.map((format) => (
            <option key={format.value} value={format.value}>
              {t(format.label)}
            </option>
          ))}
        </select>
      </Field>
    </AccordionShell>
  );
}

function AppearanceControls({
  resume,
  updateResume,
}: {
  resume: Resume;
  updateResume: ResumeUpdater;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const livePageUsage = useStore((s) => s.livePageUsage);
  const pageStats = livePageUsage ?? estimatePageStats(resume);
  const pageUsage = pageStats.percent;
  const contrast = contrastRatio(resume.styles.colors.body, '#ffffff');
  const hasAtsColorWarning = !isDarkProfessionalColor(resume.styles.colors.body);
  const spacingReport = checkSpacing(resume, pageUsage);
  const spacingAlerts = spacingReport.findings.filter(
    (f) => f.severity === 'warn' || f.severity === 'danger',
  );

  const updateStyles = (patch: Partial<Resume['styles']>) => {
    updateResume((current) => ({
      ...current,
      styles: { ...current.styles, ...patch },
    }));
  };

  const updateFontSize = (key: keyof Resume['styles']['fontSize'], value: number) => {
    updateStyles({
      fontSize: { ...resume.styles.fontSize, [key]: value },
    });
  };

  const updateColor = (key: keyof Resume['styles']['colors'], value: string) => {
    updateStyles({
      colors: { ...resume.styles.colors, [key]: value },
    });
  };

  const updateMargin = (key: keyof Resume['styles']['margins'], value: number) => {
    updateStyles({
      margins: { ...resume.styles.margins, [key]: value },
    });
  };

  const updateSpacing = (key: keyof Resume['styles']['spacing'], value: number) => {
    updateStyles({
      spacing: { ...resume.styles.spacing, [key]: value },
    });
  };

  return (
    <AccordionShell
      title={t('editor.appearance')}
      open={open}
      onOpenChange={setOpen}
      leading={<div className="h-6 w-6" />}
    >
      <div className="space-y-5">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-ink-muted">{t('editor.pageUsage')}</span>
            <span className={pageUsage > 100 ? 'text-danger' : pageUsage >= 90 ? 'text-warn' : 'text-ok'}>
              {pageUsage}% · {t('editor.pageCountEstimate', { count: pageStats.estimatedPages, defaultValue: '~{{count}} pg' })}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-paper-edge">
            <div
              className={`h-full ${pageUsage > 100 ? 'bg-danger' : pageUsage >= 90 ? 'bg-warn' : 'bg-ok'}`}
              style={{ width: `${Math.min(pageUsage, 120)}%` }}
            />
          </div>
          {livePageUsage && (
            <p className="mt-1 text-[10px] text-ink-subtle">{t('editor.pageUsageLive')}</p>
          )}
        </div>

        <Field label={t('editor.font')}>
          <select
            value={resume.styles.font}
            onChange={(e) => updateStyles({ font: e.target.value as FontFamily })}
            className="input"
            style={{ fontFamily: fontPreviewStack(resume.styles.font) }}
          >
            {FONTS.map((font) => (
              <option key={font} value={font} style={{ fontFamily: fontPreviewStack(font) }}>
                {font}
                {isFallbackPdfFont(font) ? ` (${t('editor.fontPdfFallback')})` : ''}
              </option>
            ))}
          </select>
          {isFallbackPdfFont(resume.styles.font) && (
            <p className="mt-1 text-[10px] text-warn">{t('editor.fontFallbackWarn')}</p>
          )}
          {!isFallbackPdfFont(resume.styles.font) && (
            <p className="mt-1 text-[10px] text-ok">{t('editor.fontPdfExact')}</p>
          )}
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <RangeField label={t('editor.sectionHeaders')} value={resume.styles.fontSize.sectionHeader} min={8} max={18} step={0.5} suffix="pt" onChange={(value) => updateFontSize('sectionHeader', value)} />
          <RangeField label={t('editor.entryTitles')} value={resume.styles.fontSize.entryTitle} min={8} max={18} step={0.5} suffix="pt" onChange={(value) => updateFontSize('entryTitle', value)} />
          <RangeField label={t('editor.body')} value={resume.styles.fontSize.body} min={8} max={14} step={0.5} suffix="pt" onChange={(value) => updateFontSize('body', value)} />
          <RangeField label={t('editor.contactLine')} value={resume.styles.fontSize.contactLine} min={7} max={14} step={0.5} suffix="pt" onChange={(value) => updateFontSize('contactLine', value)} />
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {t('editor.colorThemes')}
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {COLOR_THEMES.map((theme) => (
              <button
                key={theme.name}
                type="button"
                className="flex items-center gap-2 rounded-md border border-paper-edge px-2 py-2 text-left text-xs hover:bg-paper-tint"
                onClick={() =>
                  updateStyles({
                    colors: {
                      name: theme.nameColor,
                      sectionHeader: theme.nameColor,
                      sectionRule: theme.rule,
                      body: theme.body,
                      accent: theme.accent,
                    },
                  })
                }
              >
                <span className="flex gap-1">
                  {[theme.nameColor, theme.rule, theme.accent].map((color) => (
                    <span
                      key={color}
                      className="h-4 w-4 rounded-sm border border-paper-edge"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                {t(theme.name)}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-subtle">
            {t('editor.colorRecommendation')}
          </p>
          {hasAtsColorWarning && (
            <InlineWarning>{t('editor.atsColorWarning')}</InlineWarning>
          )}
          {contrast < 4.5 && (
            <InlineWarning>{t('editor.contrastWarning')}</InlineWarning>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ColorField label={t('editor.name')} value={resume.styles.colors.name} onChange={(value) => updateColor('name', value)} />
          <ColorField label={t('editor.sectionHeaderOverride')} value={resume.styles.colors.sectionHeader} onChange={(value) => updateColor('sectionHeader', value)} />
          <ColorField label={t('editor.rule')} value={resume.styles.colors.sectionRule} onChange={(value) => updateColor('sectionRule', value)} />
          <ColorField label={t('editor.accent')} value={resume.styles.colors.accent} onChange={(value) => updateColor('accent', value)} />
          <ColorField label={t('editor.body')} value={resume.styles.colors.body} onChange={(value) => updateColor('body', value)} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <RangeField label={t('editor.topMargin')} value={resume.styles.margins.top} min={0.4} max={1.2} step={0.05} suffix="in" onChange={(value) => updateMargin('top', value)} />
          <RangeField label={t('editor.bottomMargin')} value={resume.styles.margins.bottom} min={0.4} max={1.2} step={0.05} suffix="in" onChange={(value) => updateMargin('bottom', value)} />
          <RangeField label={t('editor.leftMargin')} value={resume.styles.margins.left} min={0.4} max={1.2} step={0.05} suffix="in" onChange={(value) => updateMargin('left', value)} />
          <RangeField label={t('editor.rightMargin')} value={resume.styles.margins.right} min={0.4} max={1.2} step={0.05} suffix="in" onChange={(value) => updateMargin('right', value)} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <RangeField label={t('editor.sectionSpacing')} value={resume.styles.spacing.section} min={0} max={16} step={1} suffix="pt" onChange={(value) => updateSpacing('section', value)} />
          <RangeField label={t('editor.entrySpacing')} value={resume.styles.spacing.entry} min={0} max={10} step={1} suffix="pt" onChange={(value) => updateSpacing('entry', value)} />
          <RangeField label={t('editor.bulletLineHeight')} value={resume.styles.spacing.bullet} min={1} max={1.5} step={0.05} suffix="x" onChange={(value) => updateSpacing('bullet', value)} />
        </div>

        {spacingAlerts.length > 0 && (
          <div className="space-y-2 rounded-md border border-paper-edge bg-paper-tint px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">{t('editor.spacingChecker')}</span>
              <span
                className={
                  spacingReport.status === 'critical' ? 'text-danger' : 'text-warn'
                }
              >
                {t(`tips.spacingStatus.${spacingReport.status}`)}
              </span>
            </div>
            <ul className="space-y-1.5 text-[11px] text-ink-muted">
              {spacingAlerts.slice(0, 4).map((finding) => (
                <li key={finding.id} className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1">
                    {t(finding.messageKey, finding.messageValues)}
                  </span>
                  {finding.fix && finding.fixLabelKey && (
                    <button
                      type="button"
                      className="flex-shrink-0 text-[11px] font-medium text-accent hover:underline"
                      onClick={() =>
                        updateResume((current) => applySpacingFix(current, finding), {
                          historyKey: `spacing-fix:${finding.id}`,
                        })
                      }
                    >
                      {t(finding.fixLabelKey)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('editor.ruleStyle')}>
            <select
              value={resume.styles.ruleStyle.variant}
              onChange={(e) =>
                updateStyles({
                  ruleStyle: {
                    ...resume.styles.ruleStyle,
                    variant: e.target.value as RuleVariant,
                  },
                })
              }
              className="input"
            >
              {RULE_VARIANTS.map((rule) => (
                <option key={rule.value} value={rule.value}>
                  {t(rule.label)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('editor.ruleWeight')}>
            <select
              value={resume.styles.ruleStyle.weight}
              onChange={(e) =>
                updateStyles({
                  ruleStyle: {
                    ...resume.styles.ruleStyle,
                    weight: Number(e.target.value) as RuleWeight,
                  },
                })
              }
              className="input"
            >
              {RULE_WEIGHTS.map((weight) => (
                <option key={weight} value={weight}>
                  {weight}pt
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('editor.paperSize')}>
            <select
              value={resume.styles.paperSize}
              onChange={(e) => updateStyles({ paperSize: e.target.value as 'letter' | 'a4' })}
              className="input"
            >
              <option value="letter">{t('editor.paperLetter')}</option>
              <option value="a4">{t('editor.paperA4')}</option>
            </select>
          </Field>
          <Field label={t('editor.bulletStyle', { defaultValue: 'Bullet style' })}>
            <select
              value={resume.styles.bulletStyle ?? 'disc'}
              onChange={(e) => updateStyles({ bulletStyle: e.target.value as BulletGlyph })}
              className="input"
            >
              <option value="disc">• {t('editor.bulletDisc', { defaultValue: 'Disc' })}</option>
              <option value="circle">◦ {t('editor.bulletCircle', { defaultValue: 'Circle' })}</option>
              <option value="square">▪ {t('editor.bulletSquare', { defaultValue: 'Square' })}</option>
              <option value="dash">– {t('editor.bulletDash', { defaultValue: 'Dash' })}</option>
              <option value="arrow">› {t('editor.bulletArrow', { defaultValue: 'Arrow' })}</option>
              <option value="none">{t('editor.bulletNone', { defaultValue: 'None (no marker)' })}</option>
            </select>
          </Field>
          <label className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={Boolean(resume.styles.onePageMode)}
              onChange={(e) => updateStyles({ onePageMode: e.target.checked })}
              className="accent-ink"
            />
            {t('editor.onePageMode')}
          </label>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={Boolean(resume.styles.pageNumbers)}
              onChange={(e) => updateStyles({ pageNumbers: e.target.checked })}
              className="accent-ink"
            />
            {t('editor.pageNumbers')}
          </label>
        </div>
      </div>
    </AccordionShell>
  );
}

function SectionEditor({
  section,
  updateResume,
  dragHandle,
}: {
  section: Section;
  updateResume: ResumeUpdater;
  dragHandle: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(section.entries.length === 0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // When the preview asks us to focus this section (or a category inside it),
  // expand it and pin its header to the top of the sidebar so close/collapse
  // stays reachable. AccordionShell claims sticky whenever `open` flips true.
  const focusedSectionId = useStore((s) => s.focusedSectionId);
  const focusedEntryId = useStore((s) => s.focusedEntryId);
  const focusedBulletId = useStore((s) => s.focusedBulletId);
  const focusedSectionToken = useStore((s) => s.focusedSectionToken);
  useEffect(() => {
    if (focusedSectionId !== section.id) return;
    setOpen(true);
    let cancelled = false;
    let rafOuter = 0;
    let rafInner = 0;
    // Wait for accordion content + mobile edit-tab unhide (`display:none` →
    // visible) before measuring. Double rAF after a short delay settles layout.
    const timer = window.setTimeout(() => {
      rafOuter = window.requestAnimationFrame(() => {
        rafInner = window.requestAnimationFrame(() => {
          if (cancelled) return;
          const root = containerRef.current;
          if (!root) return;

          const bulletEl =
            focusedBulletId != null
              ? root.querySelector<HTMLElement>(
                  `[data-bullet-id="${escapeCssAttr(focusedBulletId)}"]`,
                )
              : null;
          const entryEl =
            focusedEntryId != null
              ? root.querySelector<HTMLElement>(
                  `[data-entry-id="${escapeCssAttr(focusedEntryId)}"]`,
                )
              : null;
          const target = bulletEl ?? entryEl ?? root;
          const scrollParent = findScrollParent(root);
          if (!scrollParent) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            const parentTop = scrollParent.getBoundingClientRect().top;
            const targetTop = target.getBoundingClientRect().top;
            scrollParent.scrollTo({
              top: scrollParent.scrollTop + (targetTop - parentTop),
              behavior: 'smooth',
            });
          }

          if (bulletEl) {
            const rich = bulletEl.querySelector<HTMLElement>('.ProseMirror, [contenteditable="true"]');
            rich?.focus({ preventScroll: true });
          } else {
            const focusInput = entryEl?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
              'input, textarea',
            );
            focusInput?.focus({ preventScroll: true });
          }
        });
      });
    }, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(rafOuter);
      window.cancelAnimationFrame(rafInner);
    };
  }, [focusedSectionId, focusedEntryId, focusedBulletId, focusedSectionToken, section.id]);

  // When another section (or the header) is jumped to, collapse this one so
  // sticky headers don't fight and the jumped target stays easy to find.
  useEffect(() => {
    if (!focusedSectionId || focusedSectionId === section.id) return;
    setOpen(false);
  }, [focusedSectionId, focusedSectionToken, section.id]);

  const patchSection = (patch: Partial<Section>) => {
    updateResume((current) => ({
      ...current,
      sections: current.sections.map((item) =>
        item.id === section.id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const removeSection = () => {
    const before = section.title;
    updateResume((current) => ({
      ...current,
      sections: current.sections
        .filter((item) => item.id !== section.id)
        .sort((a, b) => a.order - b.order)
        .map((item, order) => ({ ...item, order })),
    }));
    toast(t('editor.removeSection', { title: before }), {
      tone: 'info',
      action: {
        label: t('editor.undo'),
        onClick: () => useStore.getState().undoResume(),
      },
      ttl: 4000,
    });
  };

  const duplicateSection = () => {
    updateResume((current) => ({
      ...current,
      sections: [
        ...current.sections,
        cloneSection(section, current.sections.length, t),
      ],
    }));
  };

  const addEntry = () => {
    updateResume((current) => ({
      ...current,
      sections: current.sections.map((item) =>
        item.id === section.id
          ? { ...item, entries: [...item.entries, createEntry(item, t, current.template)] }
          : item,
      ),
    }));
  };

  const updateEntry = (entryId: string, patch: Partial<Entry>) => {
    patchSection({
      entries: section.entries.map((entry) =>
        entry.id === entryId ? { ...entry, ...patch } : entry,
      ),
    });
  };

  const removeEntry = (entryId: string) => {
    patchSection({ entries: section.entries.filter((entry) => entry.id !== entryId) });
  };

  const duplicateEntry = (entry: Entry) => {
    patchSection({ entries: [...section.entries, cloneEntry(entry)] });
  };

  const reorderEntries = (nextOrder: Entry[]) => {
    patchSection({ entries: nextOrder });
  };

  const content = sectionContentKind(section);

  return (
    <div ref={containerRef} data-section-id={section.id}>
      <AccordionShell
        title={
          <input
            value={section.title}
            onChange={(e) => patchSection({ title: e.target.value })}
            aria-label={t('editor.sectionName')}
            placeholder={t('editor.untitledSection')}
            className="h-8 w-full rounded border border-transparent bg-transparent px-2 text-sm font-medium text-ink hover:border-paper-edge hover:bg-paper-tint focus:border-accent focus:bg-paper focus:outline-none"
          />
        }
        toggleLabel={t('editor.toggleSection', {
          title: section.title || t('editor.untitledSection'),
        })}
        open={open}
        onOpenChange={setOpen}
        forceStickyToken={focusedSectionId === section.id ? focusedSectionToken : 0}
        leading={dragHandle}
        actions={
          <>
            <button
              type="button"
              className="icon-btn h-7 w-7"
              onClick={() => patchSection({ visible: !section.visible })}
              title={section.visible ? t('editor.hide') : t('editor.show')}
              aria-pressed={section.visible}
            >
              {section.visible ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
            <button
              type="button"
              className="icon-btn h-7 w-7"
              onClick={duplicateSection}
              title={t('common.duplicate')}
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              className="icon-btn h-7 w-7"
              onClick={removeSection}
              title={t('common.remove')}
            >
              <Trash2 size={14} />
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2">
            <Field label={t('editor.sectionTypeLabel')}>
              <select
                value={section.type}
                onChange={(e) => {
                  const type = e.target.value as SectionType;
                  patchSection({
                    type,
                    title: section.title || defaultSectionTitle(type, t),
                    layout: defaultLayoutForSection(type),
                  });
                }}
                className="input"
              >
                {SECTION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {sectionTypeLabel(type, t)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {section.type === 'custom' && (
            <Field label={t('editor.layout')}>
              <select
                value={section.layout}
                onChange={(e) => patchSection({ layout: e.target.value as SectionLayout })}
                className="input"
              >
                <option value="entry-based">{t('editor.layoutEntry')}</option>
                <option value="bullet-list">{t('editor.layoutBullet')}</option>
                <option value="text-block">{t('editor.layoutText')}</option>
                <option value="skills-grid">{t('editor.layoutSkills')}</option>
              </select>
            </Field>
          )}

          {content === 'skills' ? (
            <SkillsEditor
              section={section}
              onAdd={addEntry}
              onUpdate={updateEntry}
              onRemove={removeEntry}
              onDuplicate={duplicateEntry}
              onReorder={reorderEntries}
            />
          ) : content === 'text' ? (
            <TextBlockEditor section={section} updateSection={patchSection} />
          ) : content === 'page-break' ? (
            <PageBreakEditor />
          ) : content === 'bullets' ? (
            <BulletListEditor section={section} updateSection={patchSection} />
          ) : (
            <EntryListEditor
              section={section}
              onAdd={addEntry}
              onSample={() =>
                patchSection({ entries: [...section.entries, sampleEntryForSection(section) as Entry] })
              }
              onUpdate={updateEntry}
              onRemove={removeEntry}
              onDuplicate={duplicateEntry}
              onReorder={reorderEntries}
            />
          )}

          <SectionOverridesMount section={section} patchSection={patchSection} />
        </div>
      </AccordionShell>
    </div>
  );
}

function SectionOverridesMount({
  section,
  patchSection,
}: {
  section: Section;
  patchSection: (patch: Partial<Section>) => void;
}) {
  const resume = useStore((s) => s.currentResume);
  if (!resume) return null;
  return (
    <SectionStyleOverridesPanel
      section={section}
      resumeDefaults={{
        sectionSpacing: resume.styles.spacing.section,
        entrySpacing: resume.styles.spacing.entry,
        bodyColor: resume.styles.colors.body,
        sectionHeaderColor: resume.styles.colors.sectionHeader,
      }}
      onChange={(next) => patchSection({ styleOverrides: next })}
    />
  );
}

function EntryListEditor({
  section,
  onAdd,
  onSample,
  onUpdate,
  onRemove,
  onDuplicate,
  onReorder,
}: {
  section: Section;
  onAdd: () => void;
  onSample: () => void;
  onUpdate: (entryId: string, patch: Partial<Entry>) => void;
  onRemove: (entryId: string) => void;
  onDuplicate: (entry: Entry) => void;
  onReorder: (nextOrder: Entry[]) => void;
}) {
  const { t } = useTranslation();
  const labels = entryLabels(section.type, t);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {t('editor.entries')}
        </h4>
        <div className="flex gap-1">
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => onSample()}
            title={t('editor.insertSampleHint')}
          >
            {t('editor.insertSample')}
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={onAdd}>
            <Plus size={14} />
            {labels.add}
          </button>
        </div>
      </div>

      {section.entries.length === 0 && (
        <p className="text-xs text-ink-subtle">{t('editor.noEntries', { add: labels.add })}</p>
      )}

      <SortableList
        dndId={`entries-${section.id}`}
        items={section.entries}
        onReorder={onReorder}
        className="space-y-3"
      >
        {(entry, dragHandle) => (
          <EntryEditor
            section={section}
            entry={entry}
            index={section.entries.findIndex((e) => e.id === entry.id)}
            labels={labels}
            onUpdate={(patch) => onUpdate(entry.id, patch)}
            onRemove={() => onRemove(entry.id)}
            onDuplicate={() => onDuplicate(entry)}
            dragHandle={dragHandle}
          />
        )}
      </SortableList>

      {section.entries.length > 0 && (
        <button
          type="button"
          onClick={onAdd}
          className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-paper-edge px-3 py-2 text-xs font-medium text-ink-muted hover:border-ink-subtle hover:bg-paper-tint hover:text-ink"
        >
          <Plus size={14} />
          {labels.add}
        </button>
      )}
    </div>
  );
}

// When an Education entry is flagged as study-abroad, swap its field labels so
// the editor reads like the Study Abroad section did: Program, Host, Classes
// taken, GPA — instead of Degree, Institution, Major, etc.
function effectiveLabels(
  section: Section,
  entry: Entry,
  baseLabels: EntryLabels,
  t: TFunction,
): EntryLabels {
  if (section.type !== 'education') return baseLabels;
  if (entry.customFields?.kind !== 'study-abroad') return baseLabels;
  return {
    ...baseLabels,
    add: baseLabels.add,
    title: label(t, 'editor.program', 'Program'),
    titleSuggestions: undefined,
    subtitle: label(t, 'editor.hostInstitution', 'Host institution'),
    location: label(t, 'editor.location', 'City, Country'),
    bullets: true,
    customFields: [
      // Keep the kind selector first so the user can flip back.
      ...baseLabels.customFields.filter((f) => f.key === 'kind'),
      { key: 'gpa', label: label(t, 'editor.gpa', 'GPA'), placeholder: 'e.g. 3.85' },
      {
        key: 'coursework',
        label: label(t, 'editor.coursesTaken', 'Classes taken'),
        placeholder: label(t, 'editor.coursesTakenPlaceholder', 'Comma-separated; rendered inline as Courses: ...'),
      },
      {
        key: 'language',
        label: label(t, 'editor.languageOfInstruction', 'Language of instruction'),
        placeholder: 'e.g. Spanish, English',
      },
    ],
  };
}

function EntryEditor({
  section,
  entry,
  index,
  labels,
  onUpdate,
  onRemove,
  onDuplicate,
  dragHandle,
}: {
  section: Section;
  entry: Entry;
  index: number;
  labels: EntryLabels;
  onUpdate: (patch: Partial<Entry>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  dragHandle: ReactNode;
}) {
  const { t } = useTranslation();
  // For Education entries flagged as study-abroad, swap to study-abroad labels
  // so the editor matches what the renderer will produce.
  labels = effectiveLabels(section, entry, labels, t);
  const leftTextLength = [
    entry.title,
    entry.subtitle,
    entry.location,
    ...(entry.customFields ? Object.values(entry.customFields) : []),
  ].join(' ').length;

  const hidden = entry.visible === false;
  return (
    <div
      data-entry-id={entry.id}
      className={`rounded-md border border-paper-edge bg-paper px-3 py-3 ${hidden ? 'opacity-60' : ''}`}
    >
      <div className="mb-3 flex items-center gap-2">
        {dragHandle}
        <div className="flex-1 text-xs font-semibold text-ink-muted">
          {t('editor.entryLabel', { n: index + 1 })}
          {hidden && (
            <span className="ml-2 rounded bg-paper-tint px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-ink-subtle">
              {t('editor.hidden', { defaultValue: 'Hidden' })}
            </span>
          )}
        </div>
        <button
          type="button"
          className="icon-btn h-7 w-7"
          onClick={() => onUpdate({ visible: hidden ? true : false })}
          title={hidden ? t('editor.show', { defaultValue: 'Show on resume' }) : t('editor.hide', { defaultValue: 'Hide on resume' })}
          aria-pressed={!hidden}
        >
          {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
        <button type="button" className="icon-btn h-7 w-7" onClick={onDuplicate} title={t('common.duplicate')}>
          <Copy size={14} />
        </button>
        <button type="button" className="icon-btn h-7 w-7" onClick={onRemove} title={t('common.remove')}>
          <Trash2 size={14} />
        </button>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Field label={labels.title}>
            {labels.titleSuggestions ? (
              <>
                <input
                  value={entry.title ?? ''}
                  onChange={(e) => onUpdate({ title: e.target.value })}
                  list={`title-suggest-${entry.id}`}
                  placeholder={labels.titlePlaceholder}
                  className="input"
                />
                <datalist id={`title-suggest-${entry.id}`}>
                  {labels.titleSuggestions.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </>
            ) : (
              <input
                value={entry.title ?? ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder={labels.titlePlaceholder}
                className="input"
              />
            )}
          </Field>
          {labels.subtitle && (
            <Field label={labels.subtitle}>
              <input
                value={entry.subtitle ?? ''}
                onChange={(e) => onUpdate({ subtitle: e.target.value })}
                className="input"
              />
            </Field>
          )}
        </div>

        {labels.location && (
          <Field label={labels.location}>
            <input
              value={entry.location ?? ''}
              onChange={(e) => onUpdate({ location: e.target.value })}
              className="input"
            />
          </Field>
        )}

        {labels.customFields.map((field) => {
          // Select fields render as <select>. mccombsTrack additionally auto-
          // fills the Major field with the track's canonical major name.
          if (field.options) {
            const value = entry.customFields?.[field.key] ?? '';
            const updateOptionField = (next: string) => {
              const patch: Record<string, string> = {
                ...(entry.customFields ?? {}),
              };
              if (next) {
                patch[field.key] = next;
              } else {
                delete patch[field.key];
              }
              if (field.autoFill) {
                const filled = field.autoFill(next);
                for (const [k, v] of Object.entries(filled)) {
                  patch[k] = v;
                }
              }
              onUpdate({ customFields: patch });
            };

            if (field.key === 'kind') {
              return (
                <FieldGroup key={field.key} label={field.label}>
                  <SegmentedToggle
                    value={value === 'study-abroad' ? 'study-abroad' : ''}
                    options={[
                      { value: '', label: t('editor.entryKindDegree') },
                      { value: 'study-abroad', label: t('editor.entryKindStudyAbroadShort') },
                    ]}
                    onChange={updateOptionField}
                  />
                </FieldGroup>
              );
            }

            return (
              <Field key={field.key} label={field.label}>
                <select
                  value={value}
                  onChange={(e) => updateOptionField(e.target.value)}
                  className="input"
                >
                  <option value="">{field.placeholder ?? '—'}</option>
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
            );
          }
          return (
            <Field key={field.key} label={field.label}>
              <input
                value={entry.customFields?.[field.key] ?? ''}
                onChange={(e) =>
                  onUpdate({
                    customFields: {
                      ...(entry.customFields ?? {}),
                      [field.key]: e.target.value,
                    },
                  })
                }
                placeholder={field.placeholder}
                list={field.suggestions ? `cf-suggest-${entry.id}-${field.key}` : undefined}
                className="input"
              />
              {field.suggestions && (
                <datalist id={`cf-suggest-${entry.id}-${field.key}`}>
                  {field.suggestions.map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              )}
            </Field>
          );
        })}

        {labels.url && (
          <Field label={labels.url}>
            <input
              value={entry.url ?? ''}
              onChange={(e) => onUpdate({ url: e.target.value })}
              className="input"
            />
          </Field>
        )}

        {labels.dates && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Field label={t('editor.start')}>
              <input
                value={entry.startDate ?? ''}
                onChange={(e) => onUpdate({ startDate: e.target.value })}
                placeholder={t('editor.startPlaceholder')}
                className="input"
              />
            </Field>
            <Field label={section.type === 'publications' ? t('editor.year') : t('editor.end')}>
              <input
                value={entry.current ? t('editor.present') : entry.endDate ?? ''}
                onChange={(e) => onUpdate({ endDate: e.target.value, current: false })}
                placeholder={t('editor.endPlaceholder')}
                disabled={entry.current}
                className="input disabled:bg-paper-tint"
              />
            </Field>
            {labels.current && (
              <label className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={Boolean(entry.current)}
                  onChange={(e) =>
                    onUpdate({
                      current: e.target.checked,
                      endDate: e.target.checked ? 'Present' : '',
                    })
                  }
                  className="accent-ink"
                />
                {t('editor.current')}
              </label>
            )}
          </div>
        )}

        {leftTextLength > 90 && (
          <InlineWarning>
            {t('editor.longLeftWarning')}
          </InlineWarning>
        )}

        {labels.bullets && (
          <BulletEditor
            bullets={entry.bullets ?? []}
            onChange={(bullets) => onUpdate({ bullets })}
            dndId={`bullets-${entry.id}`}
          />
        )}
      </div>
    </div>
  );
}

function SkillsEditor({
  section,
  onAdd,
  onUpdate,
  onRemove,
  onDuplicate,
  onReorder,
}: {
  section: Section;
  onAdd: () => void;
  onUpdate: (entryId: string, patch: Partial<Entry>) => void;
  onRemove: (entryId: string) => void;
  onDuplicate: (entry: Entry) => void;
  onReorder: (next: Entry[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t('editor.categories')}</h4>
        <button type="button" className="btn-secondary text-xs" onClick={onAdd}>
          <Plus size={14} />
          {t('editor.addCategory')}
        </button>
      </div>

      {section.entries.length === 0 && (
        <p className="text-xs text-ink-subtle">
          {t('editor.noCategories')}
        </p>
      )}

      <SortableList
        dndId={`skills-${section.id}`}
        items={section.entries}
        onReorder={onReorder}
        className="space-y-3"
      >
        {(entry, dragHandle) => {
          const hidden = entry.visible === false;
          return (
          <div
            data-entry-id={entry.id}
            className={`rounded-md border border-paper-edge bg-paper px-3 py-3 ${hidden ? 'opacity-60' : ''}`}
          >
            <div className="mb-2 flex items-center gap-2">
              {dragHandle}
              <input
                value={entry.title ?? ''}
                onChange={(e) => onUpdate(entry.id, { title: e.target.value })}
                placeholder={t('editor.category')}
                className="input h-8 flex-1 text-xs"
                spellCheck={false}
              />
              <button
                type="button"
                className="icon-btn h-7 w-7"
                onClick={() => onUpdate(entry.id, { visible: hidden ? true : false })}
                title={hidden ? t('editor.show') : t('editor.hide')}
                aria-label={hidden ? t('editor.showCategory') : t('editor.hideCategory')}
                aria-pressed={!hidden}
              >
                {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              <button
                type="button"
                className="icon-btn h-7 w-7"
                onClick={() => onDuplicate(entry)}
                title={t('common.duplicate')}
                aria-label={t('editor.duplicateCategory')}
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                className="icon-btn h-7 w-7"
                onClick={() => onRemove(entry.id)}
                title={t('common.remove')}
                aria-label={t('editor.removeCategory')}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {hidden && (
              <p className="mb-2 text-[10px] uppercase tracking-wide text-ink-subtle">
                {t('editor.hidden')}
              </p>
            )}
            <textarea
              value={entry.subtitle ?? ''}
              onChange={(e) => onUpdate(entry.id, { subtitle: e.target.value })}
              placeholder={t('editor.skillsPlaceholder')}
              className="input min-h-20 resize-y text-xs"
              spellCheck
            />
          </div>
          );
        }}
      </SortableList>
    </div>
  );
}

function TextBlockEditor({
  section,
  updateSection,
}: {
  section: Section;
  updateSection: (patch: Partial<Section>) => void;
}) {
  const { t } = useTranslation();
  const entry = section.entries[0] ?? createEntry(section);
  const ensureEntry = (patch: Partial<Entry>) => {
    const next = { ...entry, ...patch };
    updateSection({ entries: [next] });
  };

  return (
    <div className="space-y-2">
      {section.type === 'summary' && (
        <div className="flex flex-wrap gap-1.5">
          {SUMMARY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="rounded-md border border-paper-edge bg-paper px-2 py-1 text-[10px] text-ink-muted hover:border-accent hover:text-accent"
              onClick={() => ensureEntry({ title: preset.text })}
            >
              {t(preset.labelKey, { defaultValue: preset.defaultLabel })}
            </button>
          ))}
        </div>
      )}
      {section.type === 'summary' && (
        <p className="text-[11px] text-ink-subtle">
          {t('editor.summaryHint', {
            defaultValue:
              'A short paragraph at the top of your resume. Hide the section or use “Hide section header” in overrides if you prefer no title.',
          })}
        </p>
      )}
      <Field label={t('editor.text')}>
        <textarea
          value={entry.title ?? ''}
          onChange={(e) => ensureEntry({ title: e.target.value })}
          className="input min-h-28 resize-y"
          placeholder={section.type === 'summary' ? t('editor.summaryPlaceholder', { defaultValue: '2–4 sentences highlighting your experience and goals…' }) : undefined}
        />
      </Field>
    </div>
  );
}

function PageBreakEditor() {
  const { t } = useTranslation();
  return (
    <p className="rounded-md border border-dashed border-paper-edge bg-paper px-3 py-2 text-[11px] text-ink-subtle">
      {t('editor.pageBreakHint', {
        defaultValue:
          'Forces a new page in PDF and Word export. Visible as a dashed line in the preview.',
      })}
    </p>
  );
}

function BulletListEditor({
  section,
  updateSection,
}: {
  section: Section;
  updateSection: (patch: Partial<Section>) => void;
}) {
  const bullets = section.entries[0]?.bullets ?? [];
  const entry = section.entries[0] ?? createEntry(section);

  return (
    <BulletEditor
      bullets={bullets}
      onChange={(nextBullets) =>
        updateSection({
          entries: [{ ...entry, bullets: nextBullets }],
        })
      }
      dndId={`bullets-${section.id}`}
    />
  );
}

function BulletEditor({
  bullets,
  onChange,
  dndId,
}: {
  bullets: Bullet[];
  onChange: (bullets: Bullet[]) => void;
  dndId?: string;
}) {
  const { t } = useTranslation();
  const ordered = [...bullets].sort((a, b) => a.order - b.order);
  const visibleCount = ordered.filter((bullet) => bullet.visible).length;
  const canAdd = ordered.length < 8;

  const updateBullet = (id: string, patch: Partial<Bullet>) => {
    onChange(ordered.map((bullet) => (bullet.id === id ? { ...bullet, ...patch } : bullet)));
  };

  const removeBullet = (id: string) => {
    onChange(
      ordered
        .filter((bullet) => bullet.id !== id)
        .map((bullet, order) => ({ ...bullet, order })),
    );
  };

  const addBullet = () => {
    if (!canAdd) return;
    onChange([
      ...ordered,
      { id: makeId(), content: '', visible: true, order: ordered.length },
    ]);
  };

  // Reassign sequential order indices after a drag so the new arrangement
  // persists (bullets are sorted by `order` on render and in every export).
  const reorderBullets = (next: Bullet[]) => {
    onChange(next.map((bullet, order) => ({ ...bullet, order })));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {t('editor.bullets')}
        </h4>
        <button type="button" className="btn-ghost text-xs" onClick={addBullet} disabled={!canAdd}>
          <Plus size={14} />
          {t('editor.addBullet')}
        </button>
      </div>

      {ordered.length === 0 && <p className="text-xs text-ink-subtle">{t('ai.noBullets')}</p>}
      {!canAdd && <InlineWarning>{t('editor.maxBulletsReached')}</InlineWarning>}
      {visibleCount > 5 && (
        <InlineWarning>
          {t('editor.bulletsTooMany')}
        </InlineWarning>
      )}

      <SortableList
        dndId={dndId ?? 'bullets'}
        items={ordered}
        onReorder={reorderBullets}
        className="space-y-2"
      >
        {(bullet, handle) => {
          const analysis = analyzeSingleBullet(bullet.content);
          const len = plainTextLen(bullet.content);
          const tooLong = len > 200;
          const wrapsLikely = len > 100;
          return (
            <div data-bullet-id={bullet.id}>
              <div className="flex gap-2">
                <span className="mt-1 shrink-0">{handle}</span>
                <button
                  type="button"
                  className="icon-btn mt-1 h-7 w-7 shrink-0"
                  onClick={() => updateBullet(bullet.id, { visible: !bullet.visible })}
                  title={bullet.visible ? t('editor.hide') : t('editor.show')}
                  aria-label={bullet.visible ? t('editor.hideBullet') : t('editor.showBullet')}
                  aria-pressed={bullet.visible}
                >
                  {bullet.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
                <RichBulletEditor
                  content={bullet.content}
                  onChange={(html) => updateBullet(bullet.id, { content: html })}
                  onEnterSplit={canAdd ? addBullet : undefined}
                  placeholder={t('editor.bulletPlaceholder')}
                />
                <button
                  type="button"
                  className="icon-btn mt-1 h-7 w-7 shrink-0"
                  onClick={() => removeBullet(bullet.id)}
                  title={t('common.remove')}
                  aria-label={t('editor.removeBullet')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {analysis.content.trim() && (
                <div className="ml-[68px] mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <BulletBadge ok={analysis.startsWithAction}>
                    {analysis.startsWithAction ? t('editor.actionVerbOk') : t('editor.actionVerbMissing')}
                  </BulletBadge>
                  <BulletBadge ok={analysis.hasMetric}>
                    {analysis.hasMetric ? t('editor.metricOk') : t('editor.metricMissing')}
                  </BulletBadge>
                  <BulletBadge ok={!wrapsLikely}>
                    {wrapsLikely
                      ? t('editor.bulletWraps', { defaultValue: 'Likely wraps · {{count}} chars', count: len })
                      : t('editor.bulletFitsOneLine', { defaultValue: 'Fits one line · {{count}} chars', count: len })}
                  </BulletBadge>
                  {tooLong && (
                    <BulletBadge ok={false}>
                      {t('editor.charCount', { count: len, max: 200 })}
                    </BulletBadge>
                  )}
                  {findWeakPhrasesInText(bullet.content).map((weak) => (
                    <span key={weak.phrase} className="inline-flex flex-wrap items-center gap-1">
                      <BulletBadge ok={false}>
                        {t('editor.weakPhrase', { phrase: weak.phrase })}
                      </BulletBadge>
                      {weak.replacements.slice(0, 2).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="rounded-full bg-paper-tint px-2 py-0.5 text-[10px] font-medium text-ink hover:bg-paper-edge"
                          title={t('editor.replaceWith', { option })}
                          onClick={() =>
                            updateBullet(bullet.id, {
                              content: replaceWeakPhrase(bullet.content, weak.phrase, option),
                            })
                          }
                        >
                          → {option}
                        </button>
                      ))}
                    </span>
                  ))}
                  {wrapsLikely && (
                    <button
                      type="button"
                      className="rounded-full bg-paper-tint px-2 py-0.5 text-[10px] font-medium text-ink hover:bg-paper-edge"
                      onClick={() => {
                        const shorter = shortenBullet(bullet.content);
                        if (shorter && shorter !== analysis.content.trim()) {
                          updateBullet(bullet.id, { content: shorter });
                        }
                      }}
                      title={t('editor.shortenHint', { defaultValue: 'Drop fillers and abbreviate common phrases to fit one line' })}
                    >
                      {t('editor.shortenBullet', { defaultValue: 'Shorten' })}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        }}
      </SortableList>
    </div>
  );
}

/** Nearest vertical scrollport — used to pin/unpin accordion headers without jumping. */
function findScrollParent(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function escapeCssAttr(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

// Only one open accordion keeps a sticky header so multiple sections don't stack.
let stickyAccordionId: string | null = null;
const stickyAccordionListeners = new Set<() => void>();

function subscribeStickyAccordion(onStoreChange: () => void) {
  stickyAccordionListeners.add(onStoreChange);
  return () => {
    stickyAccordionListeners.delete(onStoreChange);
  };
}

function getStickyAccordionId() {
  return stickyAccordionId;
}

function setStickyAccordionId(id: string | null) {
  if (stickyAccordionId === id) return;
  stickyAccordionId = id;
  stickyAccordionListeners.forEach((listener) => listener());
}

function AccordionShell({
  title,
  toggleLabel,
  open,
  onOpenChange,
  leading,
  actions,
  children,
  forceStickyToken = 0,
}: {
  title: ReactNode;
  toggleLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leading: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Bumped when preview jump targets this accordion — reclaim sticky each jump. */
  forceStickyToken?: number;
}) {
  const accordionId = useId();
  const stickyId = useSyncExternalStore(
    subscribeStickyAccordion,
    getStickyAccordionId,
    getStickyAccordionId,
  );
  const sticky = open && stickyId === accordionId;
  const rootRef = useRef<HTMLDivElement | null>(null);
  // After collapse, keep the header at the same viewport Y so the sidebar doesn't jump.
  const pendingCloseTop = useRef<number | null>(null);
  // After expand, pin the header to the top of the sidebar for easy closure.
  const pendingOpenPin = useRef(false);
  // Track prior open so external opens (preview jump → parent setOpen(true))
  // still claim sticky ownership — chevron path goes through setOpen below.
  const wasOpenRef = useRef(open);

  const setOpen = (next: boolean) => {
    const root = rootRef.current;
    if (root) {
      if (!next && open) {
        pendingCloseTop.current = root.getBoundingClientRect().top;
        pendingOpenPin.current = false;
        if (stickyAccordionId === accordionId) setStickyAccordionId(null);
      } else if (next && !open) {
        pendingOpenPin.current = true;
        pendingCloseTop.current = null;
        setStickyAccordionId(accordionId);
      }
    } else if (next) {
      setStickyAccordionId(accordionId);
    } else if (stickyAccordionId === accordionId) {
      setStickyAccordionId(null);
    }
    onOpenChange(next);
  };

  useLayoutEffect(() => {
    const becameOpen = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    // Preview click-to-jump flips `open` via the parent without calling setOpen
    // above — claim sticky so the header stays pinned while editing categories.
    if (becameOpen || (forceStickyToken > 0 && open)) {
      setStickyAccordionId(accordionId);
      // Re-jumps (already open) must also pin — otherwise only sticky ownership
      // flips and the delayed SectionEditor scroll can miss when layout is mid-update.
      pendingOpenPin.current = true;
    }

    const root = rootRef.current;
    if (!root) return;
    const scrollParent = findScrollParent(root);
    if (!scrollParent) {
      pendingCloseTop.current = null;
      pendingOpenPin.current = false;
      return;
    }

    if (!open && pendingCloseTop.current != null) {
      const afterTop = root.getBoundingClientRect().top;
      scrollParent.scrollTop += afterTop - pendingCloseTop.current;
      pendingCloseTop.current = null;
      return;
    }

    if (open && pendingOpenPin.current) {
      pendingOpenPin.current = false;
      const parentTop = scrollParent.getBoundingClientRect().top;
      const headerTop = root.getBoundingClientRect().top;
      scrollParent.scrollTop += headerTop - parentTop;
    }
  }, [open, accordionId, forceStickyToken]);

  useEffect(() => {
    if (!open && stickyAccordionId === accordionId) {
      setStickyAccordionId(null);
    }
  }, [open, accordionId]);

  useEffect(() => {
    return () => {
      if (stickyAccordionId === accordionId) setStickyAccordionId(null);
    };
  }, [accordionId]);

  return (
    <div
      ref={rootRef}
      className={`rounded-md border border-paper-edge bg-paper shadow-[0_1px_0_rgb(var(--c-paper-edge)/0.55)] ${
        sticky ? 'ring-1 ring-accent/20' : ''
      }`}
    >
      <div
        className={`flex items-center gap-1 px-2 py-2 ${
          sticky
            ? 'sticky top-0 z-20 rounded-t-[5px] border-b border-paper-edge bg-paper/95 shadow-sm backdrop-blur-sm'
            : open
              ? 'border-b border-paper-edge'
              : ''
        }`}
      >
        {leading}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex h-7 w-7 flex-none items-center justify-center rounded text-ink-muted hover:bg-paper-tint hover:text-ink"
          aria-expanded={open}
          aria-label={toggleLabel ?? (typeof title === 'string' ? title : undefined)}
          title={toggleLabel ?? (typeof title === 'string' ? title : undefined)}
        >
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        {typeof title === 'string' ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="min-w-0 flex-1 rounded px-1 py-0.5 text-left text-sm font-medium text-ink hover:bg-paper-tint"
            aria-expanded={open}
          >
            <span className="block truncate">{title}</span>
          </button>
        ) : (
          <div className="min-w-0 flex-1">{title}</div>
        )}
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      {open && <div className="px-4 py-4">{children}</div>}
    </div>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-medium text-ink-muted">
        <span>{label}</span>
        <span>
          {Number.isInteger(value) ? value : value.toFixed(step < 0.1 ? 2 : 1)}
          {suffix}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-ink"
        aria-valuetext={`${Number.isInteger(value) ? value : value.toFixed(2)} ${suffix === 'in' ? 'inches' : suffix === 'pt' ? 'points' : suffix === 'x' ? 'line height' : suffix}`}
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const isValid = /^#[0-9a-fA-F]{6}$/.test(draft);
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-muted">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => {
            setDraft(e.target.value);
            onChange(e.target.value);
          }}
          className="h-9 w-10 rounded border border-paper-edge bg-paper p-1"
          aria-label={t('editor.colorPickerFor', { label })}
        />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (isValid) onChange(draft);
            else setDraft(value);
          }}
          className={`input text-xs ${!isValid ? 'border-warn' : ''}`}
          aria-label={t('editor.hexValueFor', { label })}
          aria-invalid={!isValid}
        />
      </div>
    </label>
  );
}

function SegmentedToggle({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div
      className="grid grid-cols-2 rounded-md border border-paper-edge bg-paper-tint p-0.5"
      role="radiogroup"
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value || 'default'}
            type="button"
            role="radio"
            aria-checked={active}
            className={`h-8 rounded px-2 text-xs font-medium ${
              active
                ? 'bg-paper text-ink shadow-sm'
                : 'text-ink-muted hover:bg-paper/70 hover:text-ink'
            }`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-muted">{label}</span>
      {children}
    </label>
  );
}

function FieldGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="block">
      <span className="mb-1 block text-xs font-medium text-ink-muted">{label}</span>
      {children}
    </div>
  );
}

function InlineWarning({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex items-start gap-1.5 rounded-md bg-yellow-50 px-2 py-1.5 text-xs text-warn">
      <AlertTriangle size={13} className="mt-0.5 flex-none" />
      <span>{children}</span>
    </div>
  );
}

interface CustomFieldConfig {
  key: string;
  label: string;
  placeholder?: string;
  // Datalist suggestions for free-text inputs.
  suggestions?: string[];
  // If present, the field renders as a <select>. autoFill optionally returns
  // additional customFields to set when the user picks an option (used by the
  // McCombs track selector to populate Major).
  options?: { value: string; label: string }[];
  autoFill?: (value: string) => Record<string, string>;
}

interface EntryLabels {
  add: string;
  title: string;
  // Datalist suggestions for the title input (e.g. degree shortforms/longforms).
  titleSuggestions?: string[];
  titlePlaceholder?: string;
  subtitle?: string;
  location?: string;
  dates: boolean;
  current: boolean;
  bullets: boolean;
  url?: string;
  customFields: CustomFieldConfig[];
}

function entryLabels(type: SectionType, t?: TFunction): EntryLabels {
  switch (type) {
    case 'education':
      return {
        add: label(t, 'editor.addSchool', 'Add school'),
        title: label(t, 'editor.degree', 'Degree'),
        titleSuggestions: DEGREE_SUGGESTIONS,
        titlePlaceholder: label(t, 'editor.degreePlaceholder', 'e.g. BBA or Bachelor of Business Administration'),
        subtitle: label(t, 'editor.institution', 'Institution'),
        location: label(t, 'editor.location', 'Location'),
        dates: true,
        current: false,
        bullets: false,
        customFields: [
          {
            key: 'kind',
            label: label(t, 'editor.entryKind', 'Entry type'),
            placeholder: label(t, 'editor.entryKindRegular', 'Regular degree'),
            options: [
              { value: 'study-abroad', label: label(t, 'editor.entryKindStudyAbroad', 'Study abroad (in this section)') },
            ],
          },
          {
            key: 'mccombsTrack',
            label: label(t, 'editor.mccombsTrack', 'McCombs track (UT Austin)'),
            placeholder: label(t, 'editor.mccombsTrackPlaceholder', 'Not a McCombs student'),
            options: MCCOMBS_TRACKS.map((tr) => ({ value: tr.value, label: tr.label })),
            autoFill: (value): Record<string, string> => {
              const found = MCCOMBS_TRACKS.find((tr) => tr.value === value);
              if (!found) return {};
              return { major: found.major };
            },
          },
          { key: 'major', label: label(t, 'editor.major', 'Major'), placeholder: label(t, 'editor.majorPlaceholder', 'e.g. Electrical and Computer Engineering') },
          { key: 'secondMajor', label: label(t, 'editor.secondMajor', 'Second major'), placeholder: label(t, 'editor.secondMajorPlaceholder', 'Optional additional major') },
          { key: 'track', label: label(t, 'editor.track', 'Track / concentration'), placeholder: label(t, 'editor.trackPlaceholder', 'e.g. Corporate Finance & Investment Banking') },
          { key: 'minor', label: label(t, 'editor.minor', 'Minor'), placeholder: label(t, 'editor.minorPlaceholder', 'e.g. Business, Mathematics') },
          { key: 'certificate', label: label(t, 'editor.certificate', 'Certificate'), placeholder: label(t, 'editor.certificatePlaceholder', 'e.g. Digital Arts & Media, Elements of Computing') },
          { key: 'additionalCoursework', label: label(t, 'editor.additionalCoursework', 'Additional coursework'), placeholder: label(t, 'editor.additionalCourseworkPlaceholder', 'e.g. Marketing, 9 hours') },
          { key: 'coursework', label: label(t, 'editor.coursework', 'Relevant coursework'), placeholder: label(t, 'editor.courseworkPlaceholder', 'Comma-separated; rendered below the entry') },
          { key: 'studyAbroad', label: label(t, 'editor.studyAbroad', 'Study abroad (inline)'), placeholder: label(t, 'editor.studyAbroadPlaceholder', 'Inline note. For a full row, use the Study Abroad section.') },
          { key: 'gpa', label: label(t, 'editor.gpa', 'GPA') },
          { key: 'honors', label: label(t, 'editor.honors', 'Honors / Awards') },
        ],
      };
    case 'study-abroad':
      return {
        add: label(t, 'editor.addStudyAbroad', 'Add study abroad'),
        title: label(t, 'editor.program', 'Program'),
        subtitle: label(t, 'editor.hostInstitution', 'Host institution'),
        location: label(t, 'editor.location', 'City, Country'),
        dates: true,
        current: false,
        bullets: true,
        customFields: [
          { key: 'gpa', label: label(t, 'editor.gpa', 'GPA'), placeholder: label(t, 'editor.gpaPlaceholder', 'e.g. 3.85') },
          { key: 'coursework', label: label(t, 'editor.coursesTaken', 'Courses taken'), placeholder: label(t, 'editor.coursesTakenPlaceholder', 'Comma-separated; rendered inline as Courses: ...') },
          { key: 'language', label: label(t, 'editor.languageOfInstruction', 'Language of instruction'), placeholder: 'e.g. Spanish, English' },
        ],
      };
    case 'projects':
      return {
        add: label(t, 'editor.addProject', 'Add project'),
        title: label(t, 'editor.project', 'Project'),
        subtitle: label(t, 'editor.techStack', 'Tech stack'),
        dates: true,
        current: false,
        bullets: true,
        url: label(t, 'editor.projectUrl', 'Project URL'),
        customFields: [{ key: 'githubUrl', label: label(t, 'editor.githubUrl', 'GitHub URL') }],
      };
    case 'leadership':
      return {
        add: label(t, 'editor.addRole', 'Add role'),
        title: label(t, 'editor.role', 'Role'),
        subtitle: label(t, 'editor.organization', 'Organization'),
        location: label(t, 'editor.location', 'Location'),
        dates: true,
        current: true,
        bullets: true,
        customFields: [],
      };
    case 'research':
      return {
        add: label(t, 'editor.addResearch', 'Add research'),
        title: label(t, 'editor.role', 'Role'),
        subtitle: label(t, 'editor.labPi', 'Lab / PI'),
        location: label(t, 'editor.institution', 'Institution'),
        dates: true,
        current: true,
        bullets: true,
        customFields: [],
      };
    case 'awards':
      return {
        add: label(t, 'editor.addAward', 'Add award'),
        title: label(t, 'editor.award', 'Award'),
        subtitle: label(t, 'editor.issuingOrganization', 'Issuing organization'),
        dates: true,
        current: false,
        bullets: false,
        customFields: [],
      };
    case 'certifications':
      return {
        add: label(t, 'editor.addCertification', 'Add certification'),
        title: label(t, 'editor.certification', 'Certification'),
        subtitle: label(t, 'editor.issuingBody', 'Issuing body'),
        dates: true,
        current: false,
        bullets: false,
        url: label(t, 'editor.credentialUrl', 'Credential URL'),
        customFields: [],
      };
    case 'publications':
      return {
        add: label(t, 'editor.addPublication', 'Add publication'),
        title: label(t, 'editor.title', 'Title'),
        subtitle: label(t, 'editor.authors', 'Authors'),
        dates: true,
        current: false,
        bullets: false,
        url: label(t, 'editor.doiUrl', 'DOI / URL'),
        customFields: [{ key: 'venue', label: label(t, 'editor.venue', 'Journal / Conference') }],
      };
    case 'custom':
      return {
        add: label(t, 'editor.addEntry', 'Add entry'),
        title: label(t, 'editor.title', 'Title'),
        subtitle: label(t, 'editor.subtitle', 'Subtitle'),
        location: label(t, 'editor.location', 'Location'),
        dates: true,
        current: false,
        bullets: true,
        url: 'URL',
        customFields: [],
      };
    case 'experience':
    default:
      return {
        add: label(t, 'editor.addRole', 'Add role'),
        title: label(t, 'editor.jobTitle', 'Job title'),
        subtitle: label(t, 'editor.company', 'Company'),
        location: label(t, 'editor.location', 'Location'),
        dates: true,
        current: true,
        bullets: true,
        customFields: [],
      };
  }
}

function createSection(type: SectionType, order: number, t?: TFunction): Section {
  return {
    id: makeId(),
    type,
    title: defaultSectionTitle(type, t),
    visible: true,
    order,
    layout: defaultLayoutForSection(type),
    entries: [],
  };
}

function createEntry(section: Section, t?: TFunction, templateId?: TemplateId): Entry {
  if (section.type === 'skills' || section.layout === 'skills-grid') {
    return {
      id: makeId(),
      title: label(t, 'editor.defaultSkillCategory', 'Languages'),
      subtitle: '',
      visible: true,
    };
  }
  if (section.type === 'summary' || section.layout === 'text-block') {
    return { id: makeId(), title: '' };
  }
  if (section.layout === 'bullet-list') {
    return {
      id: makeId(),
      bullets: [{ id: makeId(), content: '', visible: true, order: 0 }],
    };
  }
  return {
    id: makeId(),
    title: '',
    subtitle: '',
    location: '',
    startDate: '',
    endDate: '',
    current: false,
    bullets: entryLabels(section.type).bullets
      ? [{ id: makeId(), content: '', visible: true, order: 0 }]
      : [],
    customFields:
      templateId === 'mccombs' && section.type === 'education'
        ? { mccombsTrack: 'undeclared', major: 'Undeclared Business' }
        : {},
  };
}

function cloneSection(section: Section, order: number, t?: TFunction): Section {
  return {
    ...section,
    id: makeId(),
    title: t ? t('editor.copySuffix', { title: section.title }) : `${section.title} Copy`,
    order,
    entries: section.entries.map(cloneEntry),
  };
}

function cloneEntry(entry: Entry): Entry {
  return {
    ...entry,
    id: makeId(),
    bullets: entry.bullets?.map((bullet) => ({ ...bullet, id: makeId() })),
    customFields: entry.customFields ? { ...entry.customFields } : undefined,
  };
}

function defaultLayoutForSection(type: SectionType): SectionLayout {
  if (type === 'skills') return 'skills-grid';
  if (type === 'summary') return 'text-block';
  return 'entry-based';
}

function sectionContentKind(section: Section): 'entries' | 'skills' | 'text' | 'bullets' | 'page-break' {
  if (section.type === 'page-break') return 'page-break';
  if (section.type === 'skills' || section.layout === 'skills-grid') return 'skills';
  if (section.type === 'summary' || section.layout === 'text-block') return 'text';
  if (section.layout === 'bullet-list') return 'bullets';
  return 'entries';
}

function defaultSectionTitle(type: SectionType, t?: TFunction): string {
  switch (type) {
    case 'page-break':
      return label(t, 'editor.sectionPageBreak', 'Page Break');
    case 'experience':
      return label(t, 'editor.sectionExperience', 'Experience');
    case 'education':
      return label(t, 'editor.sectionEducation', 'Education');
    case 'study-abroad':
      return label(t, 'editor.sectionStudyAbroad', 'Study Abroad');
    case 'projects':
      return label(t, 'editor.sectionProjects', 'Projects');
    case 'skills':
      return label(t, 'editor.sectionSkills', 'Skills');
    case 'leadership':
      return label(t, 'editor.sectionLeadership', 'Leadership');
    case 'research':
      return label(t, 'editor.sectionResearch', 'Research');
    case 'awards':
      return label(t, 'editor.sectionAwards', 'Awards & Honors');
    case 'certifications':
      return label(t, 'editor.sectionCertifications', 'Certifications');
    case 'publications':
      return label(t, 'editor.sectionPublications', 'Publications');
    case 'summary':
      return label(t, 'editor.sectionSummary', 'Summary');
    case 'custom':
      return label(t, 'editor.sectionCustom', 'Custom Section');
  }
}

function sectionTypeLabel(type: SectionType, t?: TFunction): string {
  return defaultSectionTitle(type, t);
}

function label(t: TFunction | undefined, key: string, fallback: string): string {
  return t ? t(key) : fallback;
}

function nextContactType(fields: ContactField[]): ContactFieldType {
  return CONTACT_TYPES.find((type) => !fields.some((field) => field.type === type)) ?? 'custom';
}

function contactWarning(field: ContactField, t: TFunction): string | null {
  const value = field.value.trim();
  if (!value) return null;

  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return t('editor.emailWarning');
  }
  if (field.type === 'linkedin' && !/(^https?:\/\/)?(www\.)?linkedin\.com\/in\/[^/\s]+\/?$/i.test(value)) {
    return t('editor.linkedinWarning');
  }
  if (field.type === 'github' && !/(^https?:\/\/)?(www\.)?github\.com\/[^/\s]+\/?$/i.test(value)) {
    return t('editor.githubWarning');
  }
  return null;
}

function contactTypeLabel(type: ContactFieldType, t: TFunction): string {
  switch (type) {
    case 'email':
      return t('editor.contactEmail');
    case 'phone':
      return t('editor.contactPhone');
    case 'linkedin':
      return t('editor.contactLinkedIn');
    case 'github':
      return t('editor.contactGitHub');
    case 'website':
      return t('editor.contactWebsite');
    case 'location':
      return t('editor.contactLocation');
    case 'twitter':
      return t('editor.contactTwitter');
    case 'custom':
      return t('editor.contactCustom');
  }
}

function contactPlaceholder(type: ContactFieldType, t: TFunction): string {
  switch (type) {
    case 'email':
      return t('editor.contactPlaceholderEmail');
    case 'phone':
      return t('editor.contactPlaceholderPhone');
    case 'linkedin':
      return t('editor.contactPlaceholderLinkedIn');
    case 'github':
      return t('editor.contactPlaceholderGitHub');
    case 'website':
      return t('editor.contactPlaceholderWebsite');
    case 'location':
      return t('editor.contactPlaceholderLocation');
    case 'twitter':
      return t('editor.contactPlaceholderTwitter');
    case 'custom':
      return t('editor.contactPlaceholderCustom');
  }
}

function plainTextLen(html: string): number {
  return html.replace(/<[^>]*>/g, '').length;
}

function BulletBadge({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span
      className={`rounded-full border px-1.5 py-0.5 font-medium ${
        ok ? 'border-green-200 bg-green-50 text-ok' : 'border-yellow-200 bg-yellow-50 text-warn'
      }`}
    >
      {children}
    </span>
  );
}
