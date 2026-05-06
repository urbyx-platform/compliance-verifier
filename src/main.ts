import { renderVerdict } from './render';
import { verifyAuditPack } from './verify';

declare const __COMMIT_SHA__: string;

const VERIFIER_COMMIT = typeof __COMMIT_SHA__ !== 'undefined' ? __COMMIT_SHA__ : 'dev';
const VERIFIER_VERSION = '1.0';

const setText = (id: string, text: string): void => {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
};

const setHref = (id: string, href: string): void => {
  const el = document.getElementById(id);
  if (el && el instanceof HTMLAnchorElement) el.href = href;
};

const setHtml = (id: string, html: string): void => {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
};

const main = (): void => {
  setText('commit-sha', VERIFIER_COMMIT);
  setHref(
    'sri-link',
    `https://github.com/urbyx-platform/compliance-verifier/releases/tag/v${VERIFIER_VERSION}/integrity.txt`
  );

  const dropzone = document.getElementById('dropzone');
  const input = document.getElementById('file-input') as HTMLInputElement | null;
  if (!dropzone || !input) return;

  dropzone.addEventListener('click', () => input.click());

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

  dropzone.addEventListener('drop', async (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = (e as DragEvent).dataTransfer?.files?.[0];
    if (file) await handleFile(file);
  });

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (file) await handleFile(file);
  });
};

const handleFile = async (file: File): Promise<void> => {
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    const result = await verifyAuditPack(json, { verifierCommit: VERIFIER_COMMIT });
    setHtml('verdict', renderVerdict(result, VERIFIER_COMMIT));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    setHtml(
      'verdict',
      `<div class="verdict fail"><strong>Could not parse pack:</strong> ${escapeHtml(message)}</div>`
    );
  }
};

const escapeHtml = (s: string): string =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      (
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        }) as Record<string, string>
      )[c] ?? c
  );

main();
