import archiver from 'archiver';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { randomUUID, createHash } from 'node:crypto';
import { posix } from 'node:path';
import { jobRelative, resolveWithin, safeName, assertNoSymlinks } from './paths.js';
import { preflight, verifyMount } from './storage.js';
export const PART_OVERHEAD = 1048576;
// Reserve ample ZIP overhead for source entries and long UTF-8 sanitized names.
export const ENTRY_OVERHEAD = 16384;
export function sliceLength(fileRemaining, partRemaining) {
  return Math.min(fileRemaining, Math.max(0, partRemaining - ENTRY_OVERHEAD));
}
const README = `YOUR DATA EXPORT\nThis package contains the available files for your selected dataset.\n`;

export function uniqueEntryName(folderPath, fileName, used) {
  const folders = folderPath.map(safeName), safeFile = safeName(fileName);
  const extension = posix.extname(safeFile), stem = extension ? safeFile.slice(0, -extension.length) : safeFile;
  let candidate = folders.concat(safeFile).join('/'), suffix = 0;
  while (used.has(candidate.toLocaleLowerCase('en-US'))) {
    suffix += 1;
    candidate = folders.concat(`${stem}_${suffix}${extension}`).join('/');
  }
  used.add(candidate.toLocaleLowerCase('en-US'));
  return candidate;
}
export async function packageFiles(config, repo, job, { mount = verifyMount, disk = preflight, log = null } = {}) {
  await mount(config);
  const relativeDir = jobRelative(Number(job.client_id), job.id) + '/parts';
  const usedEntries = new Set();
  await assertNoSymlinks(config.root, relativeDir);
  await repo.db.query("UPDATE export_parts SET status='building' WHERE export_id=$1", [job.id]);
  let current = null, number = 0;
  async function openPart() {
    await disk(config, PART_OVERHEAD);
    const filename = `export-${job.dataset_key}-${job.id}-part-${String(++number).padStart(5, '0')}.zip`;
    const relative = relativeDir + '/' + filename;
    const destination = resolveWithin(config.root, relative);
    await fsp.rm(destination + '.part', { force: true });
    const archive = archiver('zip', { forceZip64: true, store: true });
    const digest = createHash('sha256');
    let size = 0;
    const meter = new Transform({ transform(chunk, encoding, callback) {
      size += chunk.length;
      if (size > config.maxPartBytes) return callback(new Error('part_limit_exceeded'));
      digest.update(chunk); callback(null, chunk);
    } });
    const output = fs.createWriteStream(destination + '.part', {
      flags: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode: 0o640 });
    const pumping = pipeline(archive, meter, output);
    // Attach an immediate rejection handler; errors are propagated again when finalizing.
    pumping.catch(() => archive.abort());
    archive.on('warning', error => archive.destroy(error));
    archive.append(README, { name: 'README.txt', date: new Date(job.created_at) });
    const part = (await repo.db.query(`INSERT INTO export_parts(id,export_id,client_id,part_number,filename,relative_path,expires_at)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(export_id,part_number) DO UPDATE
      SET status='building',filename=EXCLUDED.filename,relative_path=EXCLUDED.relative_path,expires_at=EXCLUDED.expires_at RETURNING id`,
    [randomUUID(), job.id, job.client_id, number, filename, relative, job.expires_at])).rows[0];
    current = { archive, pumping, destination, partId: part.id, remaining: config.maxPartBytes - PART_OVERHEAD,
      getSize: () => size, digest };
    log?.info({ event: 'zip_part_started', exportId: job.id, partId: part.id, partNumber: number }, 'ZIP part started');
  }
  async function closePart() {
    if (!current) return;
    await current.archive.finalize();
    await current.pumping;
    const handle = await fsp.open(current.destination + '.part', 'r+');
    try { await handle.sync(); } finally { await handle.close(); }
    await mount(config);
    await fsp.rename(current.destination + '.part', current.destination);
    await repo.db.query("UPDATE export_parts SET status='ready',size_bytes=$2,sha256=$3 WHERE id=$1",
      [current.partId, current.getSize(), current.digest.digest('hex')]);
    log?.info({ event: 'zip_part_completed', exportId: job.id, partId: current.partId,
      partNumber: number, sizeBytes: current.getSize() }, 'ZIP part finalized');
    current = null;
  }
  try {
    await openPart(); // Empty datasets still receive a README ZIP.
    for await (const file of repo.files(job.id, 'ready')) {
      const source = await assertNoSymlinks(config.root, file.local_path);
      const stat = await fsp.stat(source);
      if (stat.size !== Number(file.file_size)) throw new Error('source_size_mismatch');
      const entry = uniqueEntryName(file.folder_path, file.file_name, usedEntries);
      let offset = 0, segment = 0;
      const split = Number(file.file_size) > config.maxPartBytes - PART_OVERHEAD - ENTRY_OVERHEAD;
      do {
        if (current.remaining <= ENTRY_OVERHEAD) { await closePart(); await openPart(); }
        let length = sliceLength(Number(file.file_size) - offset, current.remaining);
        // Keep normal files together; split only files too large for an empty part.
        if (!split && length < Number(file.file_size)) {
          await closePart(); await openPart(); length = Number(file.file_size);
        }
        await disk(config, length + ENTRY_OVERHEAD);
        const name = split ? `${entry}.segment-${String(++segment).padStart(6, '0')}` : entry;
        const input = length === 0 ? Buffer.alloc(0) : fs.createReadStream(source, {
          start: offset, end: offset + length - 1, flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW });
        // Wait for each entry so Archiver never queues an unbounded number of streams.
        const finished = new Promise((resolve, reject) => {
          const onEntry = data => { if (data.name === name) { cleanup(); resolve(); } };
          const onError = error => { cleanup(); reject(error); };
          function cleanup() { current.archive.off('entry', onEntry); current.archive.off('error', onError); }
          current.archive.on('entry', onEntry); current.archive.once('error', onError);
        });
        current.archive.append(input, { name, date: new Date(job.created_at) });
        await finished;
        current.remaining -= length + ENTRY_OVERHEAD;
        offset += length;
      } while (offset < Number(file.file_size));
    }
    await closePart();
    // Remove obsolete DB rows from a previous interrupted packaging attempt.
    await repo.db.query('DELETE FROM export_parts WHERE export_id=$1 AND part_number>$2', [job.id, number]);
    return number;
  } catch (error) {
    if (current) { current.archive.abort(); current.archive.destroy(error); await current.pumping.catch(() => {}); }
    throw error;
  }
}
