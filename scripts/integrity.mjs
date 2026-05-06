// Generate Subresource Integrity (SRI) manifest for the built dist/.
// Output: dist/integrity.txt with one entry per file:
//   sha384-<base64hash>  <relative-path>
//
// Insurers / auditors fetch this manifest from a tagged GitHub release and
// diff it against the hashes the served verifier prints in its verdict UI.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(root, 'dist');

const walk = (dir) => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walk(path));
    else if (stat.isFile()) out.push(path);
  }
  return out;
};

const files = walk(distDir).sort();
const lines = [];
for (const file of files) {
  const data = readFileSync(file);
  const hash = createHash('sha384').update(data).digest('base64');
  const rel = relative(distDir, file);
  lines.push(`sha384-${hash}  ${rel}`);
}

const manifest = lines.join('\n') + '\n';
writeFileSync(join(distDir, 'integrity.txt'), manifest);
console.log(`Wrote ${files.length} entries to dist/integrity.txt`);
