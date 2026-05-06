import type { VerifyResult } from './verify';

export const renderVerdict = (r: VerifyResult, verifierCommit: string): string => {
  // PASS requires hash chain + pack hash valid. Schedule gap concealment
  // is explicitly NOT verified in v1; the verdict surfaces this caveat
  // honestly so an insurer doesn't think they got more than they did.
  const cls = r.chainValid && r.packHashValid ? 'pass' : 'fail';
  const heading = cls === 'pass' ? '✓ PASS (with caveats)' : '✗ FAIL';

  const lines: string[] = [
    r.chainValid
      ? `<li class="ok">✓ Hash chain intact (${r.rawPack ? (r.rawPack as { events?: unknown[] }).events?.length : 0} events verified)</li>`
      : `<li class="fail">✗ Hash chain broken at event ${r.brokenAtIndex} (${r.brokenReason})</li>`,
    r.packHashValid
      ? '<li class="ok">✓ Pack hash matches recompute</li>'
      : '<li class="fail">✗ Pack hash mismatch (sidecar tampered after generation)</li>',
    `<li class="warn">⚠ Schedule gaps: ${r.scheduleGapsDisclosed} disclosed (concealment NOT independently verified in this verifier version)</li>`,
    `<li class="info">FPAS: ${r.fpasVerifiedCount} verified, ${r.fpasUnverifiableCount} unverifiable (paste FPAA snapshot to verify)</li>`,
    `<li class="info">Imported events: ${r.importedEventCount} (chain validated from import date forward)</li>`,
  ];

  return `<div class="verdict ${cls}">
    <h2>${heading}</h2>
    <ul>${lines.join('')}</ul>
    <p class="meta">Pack version: ${r.packVersion} - Verifier commit: <code>${verifierCommit}</code></p>
  </div>`;
};
