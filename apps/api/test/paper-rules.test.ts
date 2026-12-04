import { describe, expect, it } from 'vitest';
import { FULL_PAPER_UNSUPPORTED, fullPaperSupported } from '../src/content/paper-rules';

describe('full-paper rules', () => {
  it('holds back NEET 2021 (Section B is not scored yet) and allows everything else', () => {
    expect(fullPaperSupported('neet-ug-2021-code-n2')).toBe(false);
    expect(FULL_PAPER_UNSUPPORTED.get('neet-ug-2021-code-n2')).toMatch(/Section B/);
    expect(fullPaperSupported('neet-ug-2020-code-e5')).toBe(true);
    expect(fullPaperSupported('jee-main-2024-01-27-shift-1')).toBe(true);
  });
});
