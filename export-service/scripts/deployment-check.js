// Verify a complete deployment without reading secrets, touching a DB or running migrations.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const release = JSON.parse(await fs.readFile(path.join(root, 'release-manifest.json'), 'utf8'));
  let failures = 0;
  for (const [relative, expected] of Object.entries(release.files)) {
    if (!/^(src|scripts)\/[A-Za-z0-9_.-]+\.js$/.test(relative)) throw new Error('Unsafe release path');
    const actual = createHash('sha256').update(await fs.readFile(path.join(root, relative))).digest('hex');
    const matches = actual === expected;
    console.log((matches ? 'PASS ' : 'FAIL ') + relative);
    if (!matches) failures++;
    execFileSync(process.execPath, ['--check', path.join(root, relative)], { stdio: 'pipe' });
  }
  if (failures) throw new Error('Deployed files differ from release manifest');
  const { validateFile } = await import(pathToFileURL(path.join(root, 'src/repositories.js')).href);
  validateFile({ source_file_id: 'deployment-check', file_name: 'book.pdf', folder_path: ['Probe'],
    file_size: 0, dropbox_file_path: '/static/media/book.pdf' });
  console.log('PASS path-only validator: stored Dropbox ID not required');
  console.log('PASS complete release: ' + release.release);
} catch (error) {
  console.error('FAIL deployment check:', error.name, 'Check release files, syntax and Node dependencies.');
  process.exitCode = 1;
}
