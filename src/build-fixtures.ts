// Generates the adversarial fixture suite. These fixtures ARE the format
// spec - if the verifier ever accepts a tampered pack, the moat is broken.
//
// Run:  pnpm --filter=@urbyx/verifier build-fixtures

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type ComplianceEvent,
  canonicalJson,
  computeEventHash,
  GENESIS_PREV_HASH,
} from './lib';

const FIXTURE_DIR = fileURLToPath(new URL('./__fixtures__/', import.meta.url));

const buildChain = async (n: number): Promise<ComplianceEvent[]> => {
  const events: ComplianceEvent[] = [];
  let prev: string = GENESIS_PREV_HASH;
  for (let i = 0; i < n; i++) {
    const forHashing = {
      id: `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`,
      tenant_id: '00000000-0000-0000-0000-000000000010',
      building_id: '00000000-0000-0000-0000-000000000020',
      event_type: 'inspection_recorded' as const,
      payload: {
        i,
        controlId: 'AS1851-2.4.5',
        outcome: 'pass',
        evidenceRefs: [`evidence-${i}`],
      },
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
      prev_hash: prev,
    };
    const hash = await computeEventHash(forHashing);
    events.push({ ...forHashing, hash });
    prev = hash;
  }
  return events;
};

const sha256Hex = async (s: string): Promise<string> => {
  const data = new TextEncoder().encode(s);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
};

const wrapPack = async (
  events: ComplianceEvent[],
  extra: Record<string, unknown> = {}
): Promise<Record<string, unknown>> => {
  const sansHash = {
    pack_version: '1.0',
    building: { id: 'b1', address: '12 Test St', tenantId: '00000000-0000-0000-0000-000000000010' },
    range: { from: '2025-01-01', to: '2026-01-01' },
    events,
    chain_root_hash: events.length ? events[events.length - 1].hash : '0'.repeat(64),
    gaps: { schedule: [], evidence: [] },
    fpas_practitioners: [],
    citations: {},
    fpas_registry_snapshot_date: '2026-04-15',
    ...extra,
  };
  const hash = await sha256Hex(canonicalJson(sansHash as never));
  return { ...sansHash, pack_hash: hash };
};

const write = (name: string, obj: unknown): void =>
  writeFileSync(join(FIXTURE_DIR, name), `${JSON.stringify(obj, null, 2)}\n`);

const main = async (): Promise<void> => {
  // ===== Golden fixtures (verifier MUST accept) =====

  // 1. Clean 50-event chain
  const clean = await buildChain(50);
  write('golden-clean-50.json', await wrapPack(clean));

  // 2. Golden with 10 imported events at the start (chain still valid)
  const imported = await buildChain(50);
  for (let i = 0; i < 10; i++) imported[i].event_type = 'inspection_imported';
  // Re-hash the entire chain since we mutated event_type fields
  let prev: string = GENESIS_PREV_HASH;
  for (const ev of imported) {
    ev.prev_hash = prev;
    ev.hash = await computeEventHash(ev);
    prev = ev.hash;
  }
  write('golden-with-imported.json', await wrapPack(imported));

  // 3. Golden with disclosed schedule gaps (no concealment claimed)
  const withGaps = await buildChain(50);
  write(
    'golden-with-disclosed-gaps.json',
    await wrapPack(withGaps, {
      gaps: {
        schedule: [
          {
            controlId: 'AS1851-12.4.1',
            expectedAt: '2026-01-01T00:00:00.000Z',
            daysOverdue: 47,
          },
          {
            controlId: 'AS1851-13.5.1',
            expectedAt: '2025-12-15T00:00:00.000Z',
            daysOverdue: 64,
          },
        ],
        evidence: [],
      },
    })
  );

  // ===== Adversarial fixtures (verifier MUST reject) =====

  // 4. Tampered event payload (mutate event 23 without re-hashing)
  const tampered1 = await buildChain(50);
  tampered1[23].payload = { ...tampered1[23].payload, i: 999 };
  write('adversarial-tampered-payload.json', await wrapPack(tampered1));

  // 5. Tampered event_type (mutate event 12 to a different type, no re-hash)
  const tampered2 = await buildChain(50);
  tampered2[12].event_type = 'audit_pack_generated';
  write('adversarial-tampered-event-type.json', await wrapPack(tampered2));

  // 6. Inserted event with wrong prev_hash (event 41 fakes its predecessor)
  const inserted = await buildChain(50);
  inserted[41].prev_hash = '0'.repeat(64);
  write('adversarial-inserted-no-prev.json', await wrapPack(inserted));

  // 7. Deleted events (event 30 spliced out; event 31's prev_hash now
  //    points to a missing predecessor)
  const deleted = await buildChain(50);
  deleted.splice(30, 1);
  write('adversarial-deleted-events.json', await wrapPack(deleted));

  // 8. Forged FPAS - sidecar claims a practitioner verified that doesn't
  //    appear in any registry snapshot (chain itself is intact)
  const forged = await buildChain(50);
  write(
    'adversarial-forged-fpas.json',
    await wrapPack(forged, {
      fpas_practitioners: [
        {
          fpasNumber: 'FPAS-99999',
          fullName: 'Imaginary Person',
          classes: ['2'],
          expiresAt: '2027-01-01T00:00:00.000Z',
          verificationStatus: 'verified',
        },
      ],
    })
  );

  // 9. Tampered chain_root_hash (recompute would mismatch)
  const tampered3 = await buildChain(50);
  const tamperedPack = await wrapPack(tampered3);
  tamperedPack.chain_root_hash = '0'.repeat(64); // mutate AFTER pack_hash computed
  write('adversarial-tampered-root-hash.json', tamperedPack);

  console.log('Fixtures written to', FIXTURE_DIR);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
