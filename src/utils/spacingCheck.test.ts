import { describe, expect, it } from 'vitest';
import type { Resume } from '@/types';
import {
  applyAllSpacingFixes,
  applySpacingFix,
  checkSpacing,
  SPACING_GUIDE,
} from '@/utils/spacingCheck';

function baseResume(overrides: Partial<Resume['styles']> = {}): Resume {
  return {
    id: 'r1',
    name: 'Test',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    template: 'general',
    header: { name: 'Ada', contactFields: [] },
    sections: [
      {
        id: 'sec-exp',
        type: 'experience',
        title: 'Experience',
        visible: true,
        order: 0,
        layout: 'standard',
        entries: [
          {
            id: 'e1',
            title: 'Engineer',
            bullets: [{ id: 'b1', content: 'Shipped features', visible: true, order: 0 }],
          },
        ],
      },
    ],
    styles: {
      font: 'inter',
      fontSize: { name: 22, sectionHeader: 11, entryTitle: 10, body: 10, contactLine: 9 },
      colors: {
        name: '#000',
        sectionHeader: '#000',
        sectionRule: '#000',
        body: '#000',
        accent: '#000',
      },
      margins: { top: 0.65, bottom: 0.65, left: 0.65, right: 0.65 },
      spacing: { section: 10, entry: 6, bullet: 1.15 },
      ruleStyle: { variant: 'solid', weight: 'thin' },
      dateFormat: 'Month YYYY',
      paperSize: 'letter',
      ...overrides,
    },
  } as unknown as Resume;
}

describe('checkSpacing', () => {
  it('reports balanced when margins and spacing are in range', () => {
    const report = checkSpacing(baseResume(), 80);
    expect(report.status).toBe('balanced');
    expect(report.score).toBe(100);
    expect(report.findings).toEqual([]);
  });

  it('flags margins below the print-safe minimum', () => {
    const report = checkSpacing(
      baseResume({
        margins: { top: 0.35, bottom: 0.65, left: 0.65, right: 0.65 },
      }),
      80,
    );
    expect(report.status).toBe('critical');
    expect(report.findings.some((f) => f.id === 'margin-tight-top')).toBe(true);
  });

  it('flags cramped section spacing and overcrowded pages', () => {
    const report = checkSpacing(
      baseResume({
        spacing: { section: 2, entry: 6, bullet: 1.15 },
      }),
      112,
    );
    expect(report.findings.map((f) => f.id)).toEqual(
      expect.arrayContaining(['section-cramped', 'page-overcrowded']),
    );
  });

  it('suggests opening space on a sparse page', () => {
    const report = checkSpacing(baseResume(), 40);
    const sparse = report.findings.find((f) => f.id === 'page-sparse');
    expect(sparse?.fix?.spacing?.section).toBeGreaterThanOrEqual(SPACING_GUIDE.sectionIdealMax);
  });

  it('applies a single fix and all fixes', () => {
    const resume = baseResume({
      margins: { top: 0.3, bottom: 0.3, left: 0.65, right: 0.65 },
      spacing: { section: 2, entry: 6, bullet: 1.15 },
    });
    const report = checkSpacing(resume, 80);
    const tight = report.findings.find((f) => f.id === 'margin-tight-top');
    expect(tight).toBeTruthy();
    const one = applySpacingFix(resume, tight!);
    expect(one.styles.margins.top).toBe(SPACING_GUIDE.marginMin);

    const all = applyAllSpacingFixes(resume, report);
    expect(all.styles.margins.top).toBeGreaterThanOrEqual(SPACING_GUIDE.marginMin);
    expect(all.styles.spacing.section).toBeGreaterThanOrEqual(SPACING_GUIDE.sectionMin);
  });
});
