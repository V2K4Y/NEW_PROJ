import path from 'node:path';
import fs from 'node:fs/promises';
import { HttpError, UUID } from './auth.js';
export function segment(value) {
  if (typeof value !== 'string' || !value || value.length > 255 || value === '.' || value === '..' ||
      /[\\/\x00-\x1f\x7f]/.test(value)) throw new HttpError(400, 'invalid_path');
  return value;
}
export function safeName(value) {
  return String(value || 'Unnamed').normalize('NFC').replace(/[\\/\x00-\x1f\x7f:*?"<>|]/g, '_')
    .replace(/^\.+|[ .]+$/g, '').slice(0, 100) || 'Unnamed';
}
export function jobRelative(clientId, jobId) {
  if (!Number.isSafeInteger(clientId) || clientId < 0 || !UUID.test(jobId)) throw new HttpError(400, 'invalid_path');
  return `${clientId}/${jobId}`;
}
export function resolveWithin(root, relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative) || relative.includes('\\')) throw new HttpError(400, 'invalid_path');
  relative.split('/').forEach(segment);
  const target = path.resolve(root, relative);
  if (!target.startsWith(path.resolve(root) + path.sep)) throw new HttpError(400, 'invalid_path');
  return target;
}
export async function assertNoSymlinks(root, relative) {
  let current = root;
  for (const piece of [''].concat(relative.split('/'))) {
    if (piece) current = path.join(current, segment(piece));
    const stat = await fs.lstat(current);
    if (stat.isSymbolicLink()) throw new Error('symlink_rejected');
  }
  return resolveWithin(root, relative);
}
export async function makeDirectories(root, relative) {
  let current = root;
  const rootStat = await fs.lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('unsafe_root');
  for (const piece of relative.split('/')) {
    current = path.join(current, segment(piece));
    // Inherit the parent's setgid/group instead of explicitly setting SGID,
    // which systemd RestrictSUIDSGID correctly rejects with EPERM.
    try { await fs.mkdir(current, { mode: 0o750 }); } catch (error) { if (error.code !== 'EEXIST') throw error; }
    const stat = await fs.lstat(current);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('unsafe_directory');
  }
  return current;
}
