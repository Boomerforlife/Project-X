import { afterEach, describe, expect, it } from 'vitest';
import { adsPerformance, totalsFrom } from '../src/admin-metrics/ads';

describe('admin ads (AdSense report parsing)', () => {
  it('reads metric cells after the dimension cells and rounds money to paise', () => {
    const cells = [{ value: '2026-12-01' }, { value: '12.3456' }, { value: '840' }, { value: '1500' }, { value: '3' }, { value: '14.6971' }];
    expect(totalsFrom(cells, 1)).toEqual({ earnings: 12.35, page_views: 840, impressions: 1500, clicks: 3, page_rpm: 14.7 });
  });

  it('treats missing, short or negative rows as zero instead of failing', () => {
    expect(totalsFrom(undefined)).toEqual({ earnings: 0, page_views: 0, impressions: 0, clicks: 0, page_rpm: 0 });
    expect(totalsFrom([{ value: '1' }])).toEqual({ earnings: 0, page_views: 0, impressions: 0, clicks: 0, page_rpm: 0 });
    expect(totalsFrom([{ value: '-1' }, { value: 'x' }, {}, { value: '2' }, { value: '0' }]).earnings).toBe(0);
  });

  afterEach(() => {
    delete process.env['ADSENSE_OAUTH_REFRESH_TOKEN'];
    delete process.env['ADSENSE_OAUTH_CLIENT_ID'];
  });

  it('says "not connected" (no network call) until the OAuth secrets are set', async () => {
    const r = await adsPerformance(new Date('2026-12-05T00:00:00Z'));
    expect(r.available).toBe(false);
    expect(r.note).toMatch(/not connected/i);
    expect(r.daily).toEqual([]);
  });
});
