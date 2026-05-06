import { type ComplianceEvent, canonicalJson, verifyChain } from './lib';

// The full verifier verdict. v1 covers chain integrity and pack_hash
// recompute. Schedule-gap concealment verification is deferred to v1.1
// (requires the controls.intervalDays in the pack, which is not present
// today). The verifier UI surfaces this caveat honestly.
export type VerifyResult = {
  chainValid: boolean;
  brokenAtIndex?: number;
  brokenReason?: string;
  tamperingDetected: boolean;
  packHashValid: boolean;
  fpasVerifiedCount: number;
  fpasUnverifiableCount: number;
  scheduleGapsDisclosed: number;
  scheduleConcealmentVerified: boolean;
  importedEventCount: number;
  packVersion: string;
  rawPack: unknown;
};

export type VerifyOptions = {
  verifierCommit: string;
};

const sha256Hex = async (s: string): Promise<string> => {
  const data = new TextEncoder().encode(s);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
};

type PackShape = {
  pack_version: string;
  events: ComplianceEvent[];
  pack_hash: string;
  gaps?: { schedule?: unknown[]; evidence?: unknown[] };
  fpas_practitioners?: Array<{ verificationStatus?: string }>;
};

const isPackShape = (v: unknown): v is PackShape => {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    Array.isArray(o.events) && typeof o.pack_hash === 'string' && typeof o.pack_version === 'string'
  );
};

export const verifyAuditPack = async (
  pack: unknown,
  _opts: VerifyOptions
): Promise<VerifyResult> => {
  if (!isPackShape(pack)) {
    throw new Error('Not a valid audit pack JSON (missing required fields).');
  }
  const events = pack.events;

  // 1. Chain integrity: walk events, recompute each hash, assert linkage.
  const chainResult = await verifyChain(events);

  // 2. Pack hash recompute over canonical JSON of everything except pack_hash.
  const sansHash: Record<string, unknown> = { ...(pack as object) } as Record<string, unknown>;
  delete sansHash.pack_hash;
  const recomputed = await sha256Hex(canonicalJson(sansHash as never));
  const packHashValid = recomputed === pack.pack_hash;

  // 3. FPAS practitioner counts (verifiable signals - actual snapshot
  // verification requires a registry blob the insurer pastes).
  const fpasList = pack.fpas_practitioners ?? [];
  const fpasVerified = fpasList.filter((p) => p.verificationStatus === 'verified').length;
  const fpasUnverifiable = fpasList.length - fpasVerified;

  // 4. Schedule gap counts. Concealment verification is deferred to v1.1
  // (would need controls.intervalDays in the pack to re-derive).
  const disclosedScheduleGaps = pack.gaps?.schedule?.length ?? 0;

  return {
    chainValid: chainResult.valid,
    brokenAtIndex: chainResult.valid ? undefined : chainResult.brokenAtIndex,
    brokenReason: chainResult.valid ? undefined : chainResult.reason,
    tamperingDetected: !chainResult.valid,
    packHashValid,
    fpasVerifiedCount: fpasVerified,
    fpasUnverifiableCount: fpasUnverifiable,
    scheduleGapsDisclosed: disclosedScheduleGaps,
    scheduleConcealmentVerified: false,
    importedEventCount: events.filter((e) => e.event_type === 'inspection_imported').length,
    packVersion: pack.pack_version,
    rawPack: pack,
  };
};
