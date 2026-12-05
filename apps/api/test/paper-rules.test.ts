import { describe, expect, it } from 'vitest';
import { FULL_PAPER_UNSUPPORTED, fullPaperSupported } from '../src/content/paper-rules';

describe('full-paper rules', () => {
  it('holds back NEET 2021 and 2023 (Section B is not scored yet) and allows everything else', () => {
    expect(fullPaperSupported('neet-ug-2021-code-n2')).toBe(false);
    expect(FULL_PAPER_UNSUPPORTED.get('neet-ug-2021-code-n2')).toMatch(/Section B/);
    expect(fullPaperSupported('neet-ug-2023-code-e2')).toBe(false);
    expect(fullPaperSupported('neet-ug-2024-code-s4')).toBe(false);
    expect(fullPaperSupported('neet-ug-2024-code-r3')).toBe(false);
    expect(fullPaperSupported('neet-ug-2024-code-q1')).toBe(false);
    expect(fullPaperSupported('neet-ug-2022-code-s3')).toBe(false);
    expect(fullPaperSupported('neet-ug-2026-re-code-80')).toBe(false);
    expect(fullPaperSupported('neet-ug-2020-code-e5')).toBe(true);
    expect(fullPaperSupported('neet-ug-2025-code-45')).toBe(true);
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
