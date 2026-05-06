# Urbyx Compliance Verifier

Static web verifier for Urbyx IO compliance audit packs. Drag a JSON sidecar into the page and the hash chain validates entirely in your browser - no backend calls, no trust required.

This is the source code for [verify.compliance.urbyx.io](https://verify.compliance.urbyx.io).

## Why does this exist

Urbyx IO Compliance produces "audit packs" - portable PDF + JSON evidence files documenting AS 1851-2012 routine fire safety inspections, defect histories, FPAS practitioner credentials, and tamper-evident hash chains. A building owner sends one to their insurer.

The insurer needs to verify the pack hasn't been altered, that the inspection chain is internally consistent, and that the disclosed gaps match the recompute. **They shouldn't have to take Urbyx's word for any of that.**

This verifier:

- Runs entirely client-side via WebCrypto SubtleCrypto
- Makes no calls to Urbyx servers during validation
- Is open source and reproducibly buildable from this repo
- Publishes Subresource Integrity (SRI) hashes with each release so the served bundle can be diffed against this source

## How to verify a pack

### Option 1: Use the hosted page (trust + verify)

1. Open [verify.compliance.urbyx.io](https://verify.compliance.urbyx.io)
2. Drag the `audit-pack.json` file into the drop zone
3. Read the verdict

To verify the served bundle matches this repo:

1. Look at the bottom of the page - the verifier prints its own commit SHA and SRI manifest URL
2. Fetch the SRI manifest from the GitHub release: `curl https://github.com/urbyx-platform/compliance-verifier/releases/download/v<X.Y>/integrity.txt`
3. Diff the manifest against the SRI hashes the page reports

### Option 2: Run locally (no trust required)

```bash
git clone https://github.com/urbyx-platform/compliance-verifier.git
cd compliance-verifier
pnpm install
pnpm build
open dist/index.html  # or pnpm preview
```

The build is reproducible. Same source + same Node + same dependency lockfile produces a byte-identical `dist/`.

### Option 3: Read the code (highest trust)

The chain validation logic is in `src/lib/hash.ts` (~30 lines) and the canonical JSON serializer is in `src/lib/canonical-json.ts` (RFC 8785). The whole verifier is under 600 lines of code.

## What the verifier checks

- **Hash chain integrity** - walks every event in the pack, recomputes its SHA-256 over RFC 8785 canonical JSON, asserts every `prev_hash` linkage holds. Any insertion, deletion, or in-place mutation breaks the chain at the offending event.
- **Pack hash** - recomputes the pack's own hash over the canonical JSON of all fields except `pack_hash` itself. Mutation post-generation is detected here.
- **FPAS practitioner counts** - counts verified vs unverifiable. Independent verification of practitioner records against the FPAA register is left to the insurer (paste the relevant snapshot or check fpaa.com.au directly).
- **Imported event flagging** - inspections imported from pre-event-log records are visible in the verdict.

What the verifier explicitly does NOT do (yet):

- **Schedule-gap concealment verification** - the pack discloses gap counts, but independent re-derivation requires the control schedule data which v1 packs don't include. Deferred to v1.1.

## Adversarial fixtures

The `src/__fixtures__/` directory contains 9 audit pack fixtures - 3 golden (verifier MUST accept) and 6 adversarial (verifier MUST reject with specific failure modes). These ARE the audit pack format spec. If a future change breaks the verifier's behaviour against any of them, CI fails.

Fixtures:

- `golden-clean-50.json` - 50-event chain, all valid
- `golden-with-imported.json` - 10 inspection_imported events at the start
- `golden-with-disclosed-gaps.json` - 2 schedule gaps disclosed
- `adversarial-tampered-payload.json` - mutate event 23 payload, expect chain break at index 23
- `adversarial-tampered-event-type.json` - mutate event 12 type, expect chain break at index 12
- `adversarial-inserted-no-prev.json` - event 41 has fake prev_hash, expect chain break at index 41
- `adversarial-deleted-events.json` - splice out event 30, expect chain gap detection
- `adversarial-forged-fpas.json` - chain valid but practitioner unverifiable without registry snapshot
- `adversarial-tampered-root-hash.json` - chain_root_hash mutated post-hash, expect pack hash mismatch

To regenerate (e.g. if you change the chain primitive):

```bash
pnpm build-fixtures
```

## License

MIT - see [LICENSE](./LICENSE).

## About Urbyx IO

Urbyx IO Compliance is the Australian commercial building compliance evidence platform helping NSW building owners and property managing agents produce AS 1851-2012 evidence and AFSS lodgement packs.

Reach us at [urbyx.io](https://urbyx.io).
