// Discriminated union of all event types emitted by the compliance engine.
// Payload shapes vary per event_type; the hash covers them all uniformly.
export type EventType =
  | 'inspection_recorded'
  | 'inspection_imported'
  | 'defect_raised'
  | 'defect_confirmed'
  | 'defect_remediated'
  | 'schedule_advanced'
  | 'schedule_overdue'
  | 'schedule_overdue_indeterminate'
  | 'fpas_verified'
  | 'fpas_verification_pending'
  | 'fpas_verification_failed'
  | 'fpas_verification_unresolved'
  | 'afss_pack_generated'
  | 'audit_pack_generated';

// The hash-input payload is the full row except the `hash` field itself.
export type EventForHashing = {
  id: string;
  tenant_id: string;
  building_id: string;
  event_type: EventType;
  payload: Record<string, unknown>;
  created_at: string; // ISO 8601 UTC
  prev_hash: string; // hex, or "GENESIS" for first row per tenant
};

export type ComplianceEvent = EventForHashing & {
  hash: string; // hex SHA-256 of canonicalJson(EventForHashing)
};

export const GENESIS_PREV_HASH = 'GENESIS' as const;
