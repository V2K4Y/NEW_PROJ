import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { assertNoSymlinks } from './paths.js';
const execute = promisify(execFile);
export async function verifyMount(config, executeCommand = execute) {
  const inspect = async target => {
    const { stdout } = await executeCommand('/usr/bin/findmnt', ['--json', '--target', target, '--output', 'UUID,TARGET,FSTYPE,FSROOT'], { timeout: 5000, maxBuffer: 16384 });
    return JSON.parse(stdout).filesystems?.[0];
  };
  // ProtectSystem=strict + ReadWritePaths creates a service-local bind mount
  // at the export root. Verify /data independently before accepting that view.
  const dataMount = await inspect('/data');
  const exportMount = await inspect(config.root);
  const expectedFilesystem = mount => mount?.uuid === config.mountUuid && mount?.fstype === 'ext4';
  const dedicated = config.mountTarget === config.root;
  const validLayout = dedicated
    ? dataMount?.target === '/data' && Boolean(dataMount.uuid) && dataMount.uuid !== config.mountUuid &&
      exportMount?.target === config.root && exportMount.fsroot === '/'
    : dataMount?.target === '/data' && expectedFilesystem(dataMount) &&
      ['/data', config.root].includes(exportMount?.target);
  if (!validLayout || !expectedFilesystem(exportMount)) {
    throw new Error('export_mount_unavailable');
  }
  if (await fs.realpath(config.root) !== config.root) throw new Error('export_root_symlink');
  return true;
}
export async function preflight(config, neededBytes, storage = fs, checkMount = verifyMount) {
  await checkMount(config);
  const stat = await storage.statfs(config.root, { bigint: true });
  const available = stat.bavail * stat.bsize;
  if (!Number.isSafeInteger(neededBytes) || neededBytes < 0 ||
      available < BigInt(neededBytes) + BigInt(config.reserveBytes)) throw new Error('insufficient_disk');
}
export async function authorizeStorage(config, relative) {
  await verifyMount(config);
  return assertNoSymlinks(config.root, relative);
}
