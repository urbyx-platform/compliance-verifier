import { describe, expect, it } from 'vitest';
import { renderVerdict } from '../render';
import type { VerifyResult } from '../verify';

const baseResult: VerifyResult = {
  chainValid: true,
  packHashValid: true,
  tamperingDetected: false,
  fpasVerifiedCount: 3,
  fpasUnverifiableCount: 0,
  scheduleGapsDisclosed: 0,
  scheduleConcealmentVerified: false,
  importedEventCount: 0,
  packVersion: '1.0',
  rawPack: { events: [{}, {}, {}] },
};

describe('renderVerdict', () => {
  it('renders PASS for valid chain + valid pack hash', () => {
    const html = renderVerdict(baseResult, 'commit-abc');
    expect(html).toContain('class="verdict pass"');
    expect(html).toContain('PASS');
    expect(html).not.toContain('FAIL');
  });

  it('renders FAIL when chain broken', () => {
    const html = renderVerdict(
      {
        ...baseResult,
        chainValid: false,
        tamperingDetected: true,
        brokenAtIndex: 23,
        brokenReason: 'hash mismatch',
      },
      'commit-abc'
    );
    expect(html).toContain('class="verdict fail"');
    expect(html).toContain('Hash chain broken at event 23');
    expect(html).toContain('hash mismatch');
  });

  it('renders FAIL when pack hash invalid', () => {
    const html = renderVerdict({ ...baseResult, packHashValid: false }, 'commit-abc');
    expect(html).toContain('class="verdict fail"');
    expect(html).toContain('Pack hash mismatch');
  });

  it('always surfaces the schedule-concealment caveat', () => {
    const html = renderVerdict(baseResult, 'commit-abc');
    expect(html).toContain('concealment NOT independently verified');
  });

  it('renders verifier commit SHA in the meta line', () => {
    const html = renderVerdict(baseResult, 'commit-abc');
    expect(html).toContain('commit-abc');
  });
});
