import { canonicalJson } from './canonical-json';
import type { ComplianceEvent, EventForHashing } from './types';

// Compute hex SHA-256 over the canonical JSON of the event row (excluding the hash field).
// Identical implementation runs in Node (crypto.subtle from globalThis) and browser (window.crypto.subtle).
export const computeEventHash = async (event: EventForHashing): Promise<string> => {
  const canonical = canonicalJson({
    id: event.id,
    tenant_id: event.tenant_id,
    building_id: event.building_id,
    event_type: event.event_type,
    payload: event.payload as never,
    created_at: event.created_at,
    prev_hash: event.prev_hash,
  });
  const data = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bufferToHex(digest);
};

const bufferToHex = (buf: ArrayBuffer): string => {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
};

export type ChainVerificationResult =
  | { valid: true }
  | { valid: false; brokenAtIndex: number; reason: string };

export const verifyChain = async (events: ComplianceEvent[]): Promise<ChainVerificationResult> => {
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const expectedHash = await computeEventHash({
      id: ev.id,
      tenant_id: ev.tenant_id,
      building_id: ev.building_id,
      event_type: ev.event_type,
      payload: ev.payload,
      created_at: ev.created_at,
      prev_hash: ev.prev_hash,
    });
    if (expectedHash !== ev.hash) {
      return { valid: false, brokenAtIndex: i, reason: 'hash mismatch' };
    }
    if (i > 0 && ev.prev_hash !== events[i - 1].hash) {
      return { valid: false, brokenAtIndex: i, reason: 'prev_hash linkage broken' };
    }
  }
  return { valid: true };
};
