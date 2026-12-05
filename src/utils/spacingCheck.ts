import type { Resume, ResumeStyles } from '@/types';
import { estimatePageUsage } from './styleChecks';

export type SpacingSeverity = 'info' | 'warn' | 'danger';

/** Nested partial so one-click fixes can change a single margin/spacing key. */
export type SpacingStyleFix = {
  margins?: Partial<ResumeStyles['margins']>;
  spacing?: Partial<ResumeStyles['spacing']>;
  fontSize?: Partial<ResumeStyles['fontSize']>;
  colors?: Partial<ResumeStyles['colors']>;
  ruleStyle?: Partial<ResumeStyles['ruleStyle']>;
} & Partial<
  Omit<ResumeStyles, 'margins' | 'spacing' | 'fontSize' | 'colors' | 'ruleStyle'>
>;

export interface SpacingFinding {
  id: string;
  severity: SpacingSeverity;
  messageKey: string;
  messageValues?: Record<string, string | number>;
  /** Partial styles patch for a one-click fix. Deep-merged by applySpacingFix. */
  fix?: SpacingStyleFix;
  fixLabelKey?: string;
}

export interface SpacingReport {
  /** 0–100; 100 means no spacing issues. */
  score: number;
  status: 'balanced' | 'needsAttention' | 'critical';
  findings: SpacingFinding[];
}

/** Print-safe professional ranges used by the checker. */
export const SPACING_GUIDE = {
  marginMin: 0.5,
  marginIdealMin: 0.55,
  marginIdealMax: 0.85,
  marginMax: 1.0,
  marginAsymmetry: 0.15,
  sectionMin: 6,
  sectionIdealMin: 8,
  sectionIdealMax: 12,
  sectionMax: 14,
  entryMin: 3,
  entryIdealMin: 4,
  entryIdealMax: 8,
  entryMax: 10,
  bulletMin: 1.05,
  bulletIdealMin: 1.1,
  bulletIdealMax: 1.25,
  bulletMax: 1.35,
  bodyMin: 9,
  pageSparse: 55,
  pageCrowded: 100,
  pageTight: 95,
} as const;

const BALANCED: Pick<ResumeStyles, 'margins' | 'spacing'> = {
  margins: { top: 0.65, bottom: 0.65, left: 0.65, right: 0.65 },
  spacing: { section: 10, entry: 6, bullet: 1.15 },
};

const COMPACT: Pick<ResumeStyles, 'margins' | 'spacing'> = {
  margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
  spacing: { section: 8, entry: 4, bullet: 1.1 },
};

const OPEN: Pick<ResumeStyles, 'margins' | 'spacing'> = {
  margins: { top: 0.75, bottom: 0.75, left: 0.7, right: 0.7 },
  spacing: { section: 12, entry: 7, bullet: 1.2 },
};

/**
 * Analyze resume margins, section/entry/bullet spacing, and page density.
 * Pass `pageUsagePercent` from the live preview when available.
 */
export function checkSpacing(resume: Resume, pageUsagePercent?: number): SpacingReport {
  const { margins, spacing, fontSize } = resume.styles;
  const usage = pageUsagePercent ?? estimatePageUsage(resume);
  const findings: SpacingFinding[] = [];

  const marginSides: Array<{ key: keyof typeof margins; value: number }> = [
    { key: 'top', value: margins.top },
    { key: 'bottom', value: margins.bottom },
    { key: 'left', value: margins.left },
    { key: 'right', value: margins.right },
  ];

  for (const side of marginSides) {
    if (side.value < SPACING_GUIDE.marginMin) {
      findings.push({
        id: `margin-tight-${side.key}`,
        severity: 'danger',
        messageKey: 'tips.spacingMarginTight',
        messageValues: { side: side.key, value: side.value },
        // Partial patches only — applyAll merges sequentially without clobbering.
        fix: { margins: { [side.key]: SPACING_GUIDE.marginMin } },
        fixLabelKey: 'tips.spacingFixMargin',
      });
    } else if (side.value > SPACING_GUIDE.marginMax) {
      findings.push({
        id: `margin-wide-${side.key}`,
        severity: 'warn',
        messageKey: 'tips.spacingMarginWide',
        messageValues: { side: side.key, value: side.value },
        fix: { margins: { [side.key]: SPACING_GUIDE.marginIdealMax } },
        fixLabelKey: 'tips.spacingFixMargin',
      });
    }
  }

  if (Math.abs(margins.left - margins.right) > SPACING_GUIDE.marginAsymmetry) {
    const avg = round2((margins.left + margins.right) / 2);
    findings.push({
      id: 'margin-asymmetric-lr',
      severity: 'info',
      messageKey: 'tips.spacingMarginAsymmetric',
      messageValues: { a: 'left', b: 'right' },
      fix: { margins: { left: avg, right: avg } },
      fixLabelKey: 'tips.spacingFixBalance',
    });
  }

  if (Math.abs(margins.top - margins.bottom) > SPACING_GUIDE.marginAsymmetry) {
    const avg = round2((margins.top + margins.bottom) / 2);
    findings.push({
      id: 'margin-asymmetric-tb',
      severity: 'info',
      messageKey: 'tips.spacingMarginAsymmetric',
      messageValues: { a: 'top', b: 'bottom' },
      fix: { margins: { top: avg, bottom: avg } },
      fixLabelKey: 'tips.spacingFixBalance',
    });
  }

  if (spacing.section < SPACING_GUIDE.sectionMin) {
    findings.push({
      id: 'section-cramped',
      severity: 'warn',
      messageKey: 'tips.spacingSectionCramped',
      messageValues: { value: spacing.section },
      fix: { spacing: { section: SPACING_GUIDE.sectionIdealMin } },
      fixLabelKey: 'tips.spacingFixSection',
    });
  } else if (spacing.section > SPACING_GUIDE.sectionMax) {
    findings.push({
      id: 'section-airy',
      severity: 'warn',
      messageKey: 'tips.spacingSectionAiry',
      messageValues: { value: spacing.section },
      fix: { spacing: { section: SPACING_GUIDE.sectionIdealMax } },
      fixLabelKey: 'tips.spacingFixSection',
    });
  }

  if (spacing.entry < SPACING_GUIDE.entryMin) {
    findings.push({
      id: 'entry-cramped',
      severity: 'warn',
      messageKey: 'tips.spacingEntryCramped',
      messageValues: { value: spacing.entry },
      fix: { spacing: { entry: SPACING_GUIDE.entryIdealMin } },
      fixLabelKey: 'tips.spacingFixEntry',
    });
  } else if (spacing.entry > SPACING_GUIDE.entryMax) {
    findings.push({
      id: 'entry-airy',
      severity: 'info',
      messageKey: 'tips.spacingEntryAiry',
      messageValues: { value: spacing.entry },
      fix: { spacing: { entry: SPACING_GUIDE.entryIdealMax } },
      fixLabelKey: 'tips.spacingFixEntry',
    });
  }

  if (spacing.bullet < SPACING_GUIDE.bulletMin) {
    findings.push({
      id: 'bullet-tight',
      severity: 'warn',
      messageKey: 'tips.spacingBulletTight',
      messageValues: { value: spacing.bullet },
      fix: { spacing: { bullet: SPACING_GUIDE.bulletIdealMin } },
      fixLabelKey: 'tips.spacingFixBullet',
    });
  } else if (spacing.bullet > SPACING_GUIDE.bulletMax) {
    findings.push({
      id: 'bullet-loose',
      severity: 'info',
      messageKey: 'tips.spacingBulletLoose',
      messageValues: { value: spacing.bullet },
      fix: { spacing: { bullet: SPACING_GUIDE.bulletIdealMax } },
      fixLabelKey: 'tips.spacingFixBullet',
    });
  }

  if (fontSize.body < SPACING_GUIDE.bodyMin && spacing.bullet <= SPACING_GUIDE.bulletIdealMin) {
    findings.push({
      id: 'body-cramped',
      severity: 'warn',
      messageKey: 'tips.spacingBodyCramped',
      messageValues: { body: fontSize.body, bullet: spacing.bullet },
      fix: {
        fontSize: { body: SPACING_GUIDE.bodyMin },
        spacing: { bullet: Math.max(spacing.bullet, SPACING_GUIDE.bulletIdealMin) },
      },
      fixLabelKey: 'tips.spacingFixBody',
    });
  }

  // Per-section overrides that diverge sharply from the global rhythm.
  for (const section of resume.sections) {
    if (!section.visible) continue;
    const above = section.styleOverrides?.spaceAbove;
    if (typeof above === 'number' && Math.abs(above - spacing.section) >= 8) {
      findings.push({
        id: `section-override-${section.id}`,
        severity: 'info',
        messageKey: 'tips.spacingSectionOverride',
        messageValues: { title: section.title || section.type, value: above, global: spacing.section },
      });
    }
  }

  // Density advice: overcrowded → compact; sparse → open up.
  if (usage > SPACING_GUIDE.pageCrowded) {
    findings.push({
      id: 'page-overcrowded',
      severity: 'danger',
      messageKey: 'tips.spacingPageOvercrowded',
      messageValues: { usage },
      fix: COMPACT,
      fixLabelKey: 'tips.spacingFixCompact',
    });
  } else if (usage >= SPACING_GUIDE.pageTight) {
    findings.push({
      id: 'page-tight',
      severity: 'warn',
      messageKey: 'tips.spacingPageTight',
      messageValues: { usage },
      fix: {
        spacing: {
          section: Math.min(spacing.section, 9),
          entry: Math.min(spacing.entry, 5),
          bullet: Math.min(spacing.bullet, 1.12),
        },
      },
      fixLabelKey: 'tips.spacingFixTighten',
    });
  } else if (usage < SPACING_GUIDE.pageSparse) {
    findings.push({
      id: 'page-sparse',
      severity: 'info',
      messageKey: 'tips.spacingPageSparse',
      messageValues: { usage },
      fix: OPEN,
      fixLabelKey: 'tips.spacingFixOpen',
    });
  }

  // If nothing raised and values sit outside the ideal band, offer a gentle balance.
  if (
    findings.length === 0 &&
    (margins.top < SPACING_GUIDE.marginIdealMin ||
      margins.top > SPACING_GUIDE.marginIdealMax ||
      spacing.section < SPACING_GUIDE.sectionIdealMin ||
      spacing.section > SPACING_GUIDE.sectionIdealMax)
  ) {
    findings.push({
      id: 'balance-suggest',
      severity: 'info',
      messageKey: 'tips.spacingBalanceSuggest',
      fix: BALANCED,
      fixLabelKey: 'tips.spacingFixBalance',
    });
  }

  const score = scoreFindings(findings);
  const status: SpacingReport['status'] =
    findings.some((f) => f.severity === 'danger')
      ? 'critical'
      : findings.some((f) => f.severity === 'warn')
        ? 'needsAttention'
        : 'balanced';

  return { score, status, findings };
}

/** Deep-merge a finding's style fix onto the resume. */
export function applySpacingFix(resume: Resume, finding: SpacingFinding): Resume {
  if (!finding.fix) return resume;
  return {
    ...resume,
    styles: mergeStylePatch(resume.styles, finding.fix),
  };
}

/** Apply every finding that has a fix, later findings win on conflicts. */
export function applyAllSpacingFixes(resume: Resume, report?: SpacingReport): Resume {
  const findings = (report ?? checkSpacing(resume)).findings.filter((f) => f.fix);
  return findings.reduce((next, finding) => applySpacingFix(next, finding), resume);
}

function mergeStylePatch(styles: ResumeStyles, patch: SpacingStyleFix): ResumeStyles {
  return {
    ...styles,
    ...patch,
    margins: patch.margins ? { ...styles.margins, ...patch.margins } : styles.margins,
    spacing: patch.spacing ? { ...styles.spacing, ...patch.spacing } : styles.spacing,
    fontSize: patch.fontSize ? { ...styles.fontSize, ...patch.fontSize } : styles.fontSize,
    colors: patch.colors ? { ...styles.colors, ...patch.colors } : styles.colors,
    ruleStyle: patch.ruleStyle ? { ...styles.ruleStyle, ...patch.ruleStyle } : styles.ruleStyle,
  };
}

function scoreFindings(findings: SpacingFinding[]): number {
  let score = 100;
  for (const finding of findings) {
    if (finding.severity === 'danger') score -= 18;
    else if (finding.severity === 'warn') score -= 10;
    else score -= 4;
  }
  return Math.max(0, Math.min(100, score));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
