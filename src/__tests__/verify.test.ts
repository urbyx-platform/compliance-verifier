import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { verifyAuditPack } from '../verify';

const F = (name: string): unknown => {
  const path = fileURLToPath(new URL(`../__fixtures__/${name}`, import.meta.url));
  return JSON.parse(readFileSync(path, 'utf-8'));
};

const opts = { verifierCommit: 'test' };

describe('verifyAuditPack - golden fixtures (MUST accept)', () => {
  it('accepts golden-clean-50: chain valid + pack hash valid + no tampering', async () => {
    const r = await verifyAuditPack(F('golden-clean-50.json'), opts);
    expect(r.chainValid).toBe(true);
    expect(r.packHashValid).toBe(true);
    expect(r.tamperingDetected).toBe(false);
    expect(r.importedEventCount).toBe(0);
  });

  it('accepts golden-with-imported: chain valid + 10 imported flagged', async () => {
    const r = await verifyAuditPack(F('golden-with-imported.json'), opts);
    expect(r.chainValid).toBe(true);
    expect(r.packHashValid).toBe(true);
    expect(r.importedEventCount).toBe(10);
  });

  it('accepts golden-with-disclosed-gaps: 2 gaps disclosed, no concealment claim', async () => {
    const r = await verifyAuditPack(F('golden-with-disclosed-gaps.json'), opts);
    expect(r.chainValid).toBe(true);
    expect(r.packHashValid).toBe(true);
    expect(r.scheduleGapsDisclosed).toBe(2);
    // Concealment verification is v1.1 - flagged false in v1
    expect(r.scheduleConcealmentVerified).toBe(false);
  });
});

describe('verifyAuditPack - adversarial fixtures (MUST reject)', () => {
  it('rejects adversarial-tampered-payload: chain breaks at mutated event', async () => {
    const r = await verifyAuditPack(F('adversarial-tampered-payload.json'), opts);
    expect(r.chainValid).toBe(false);
    expect(r.tamperingDetected).toBe(true);
    expect(r.brokenAtIndex).toBe(23);
  });

  it('rejects adversarial-tampered-event-type: chain breaks at mutated event', async () => {
    const r = await verifyAuditPack(F('adversarial-tampered-event-type.json'), opts);
    expect(r.chainValid).toBe(false);
    expect(r.tamperingDetected).toBe(true);
    expect(r.brokenAtIndex).toBe(12);
  });

  it('rejects adversarial-inserted-no-prev: chain breaks at faked predecessor', async () => {
    const r = await verifyAuditPack(F('adversarial-inserted-no-prev.json'), opts);
    expect(r.chainValid).toBe(false);
    expect(r.brokenAtIndex).toBe(41);
  });

  it('rejects adversarial-deleted-events: chain gap detected', async () => {
    const r = await verifyAuditPack(F('adversarial-deleted-events.json'), opts);
    expect(r.chainValid).toBe(false);
    // After splicing event 30, event 30 (formerly 31) has a prev_hash
    // pointing to old event 30's hash, which doesn't match new events[29].hash.
    expect(r.brokenAtIndex).toBe(30);
  });

  it('flags adversarial-forged-fpas: chain valid but FPAS unverifiable without snapshot', async () => {
    // Forged FPAS is detected at the snapshot-comparison layer, not the
    // chain layer. Chain itself is intact.
    const r = await verifyAuditPack(F('adversarial-forged-fpas.json'), opts);
    expect(r.chainValid).toBe(true);
    // Without a registry snapshot pasted by the insurer, the verifier
    // can only count the practitioners and report status.
    expect(r.fpasVerifiedCount).toBe(1);
    // Caveat: v1 verifier can't independently confirm FPAS-99999 doesn't
    // exist. The verdict UI must surface this as "verifiable only with
    // registry snapshot" - not auto-PASS.
  });

  it('rejects adversarial-tampered-root-hash: pack_hash recompute fails', async () => {
    // The pack_hash was computed BEFORE chain_root_hash was mutated, so
    // re-hashing the (now-mutated) sansHash object produces a different
    // value than the stored pack_hash.
    const r = await verifyAuditPack(F('adversarial-tampered-root-hash.json'), opts);
    expect(r.packHashValid).toBe(false);
  });
});

describe('verifyAuditPack - input validation', () => {
  it('throws when input is not a valid pack shape', async () => {
    await expect(verifyAuditPack({ foo: 'bar' }, opts)).rejects.toThrow(/valid audit pack/);
  });

  it('throws on null', async () => {
    await expect(verifyAuditPack(null, opts)).rejects.toThrow();
  });
});
