import { describe, expect, it } from 'vitest';
import { FULL_PAPER_UNSUPPORTED, fullPaperSupported } from '../src/content/paper-rules';

describe('full-paper rules', () => {
  it('offers complete NEET papers, Section B ones included (scored since 0033), and holds back partial copies', () => {
    for (const slug of ['neet-ug-2020-code-e5', 'neet-ug-2021-code-n2', 'neet-ug-2023-code-e2', 'neet-ug-2024-code-q1', 'neet-ug-2025-code-45']) {
      expect(fullPaperSupported(slug)).toBe(true);
    }
    for (const slug of ['neet-ug-2022-code-s3', 'neet-ug-2024-code-s4', 'neet-ug-2024-code-r3', 'neet-ug-2026-re-code-80', 'neet-ug-2026-re-code-70']) {
      expect(fullPaperSupported(slug)).toBe(false);
      expect(FULL_PAPER_UNSUPPORTED.get(slug)).toMatch(/Partial paper/);
    }
    expect(fullPaperSupported('jee-main-2024-01-27-shift-1')).toBe(true);
  });
});

describe('paper duration by exam and year', () => {
  it('uses the time NTA set for that sitting', async () => {
    const { paperMinutes } = await import('../src/services/catalog');
    expect(paperMinutes('jee-main', 2024)).toBe(180);
    expect(paperMinutes('neet-ug', 2020)).toBe(180);
    expect(paperMinutes('neet-ug', 2021)).toBe(200);
    expect(paperMinutes('neet-ug', 2024)).toBe(200);
    expect(paperMinutes('neet-ug', 2025)).toBe(180);
    expect(paperMinutes('neet-ug', null)).toBe(180);
  });
});
