"""Extend the installed null-path fix to skip empty and whitespace-only paths."""
from pathlib import Path
from datetime import datetime, timezone
import shutil
import subprocess
import sys

target = Path(sys.argv[1] if len(sys.argv) > 1 else '/opt/export-service/src/repositories.js')
node = (sys.argv[2] if len(sys.argv) > 2 else
        '/opt/node/bin/node' if Path('/opt/node/bin/node').is_file() else shutil.which('node'))
original = target.read_bytes()
source = original.decode('utf-8').replace('\r\n', '\n')
old = """export function skipNullDropboxPath(file) {
  return file !== null && typeof file === 'object' && !Array.isArray(file) &&
    file.dropbox_file_path === null;
}"""
new = """export function skipNullDropboxPath(file) {
  return file !== null && typeof file === 'object' && !Array.isArray(file) &&
    (file.dropbox_file_path === null ||
      (typeof file.dropbox_file_path === 'string' && file.dropbox_file_path.trim() === ''));
}"""
if new in source:
    print('Blank-path fix is already installed.')
    sys.exit(0)
if source.count(old) != 1:
    raise SystemExit('Expected null-path helper not found; no changes written.')
if not node:
    raise SystemExit('Node.js not found; pass its full path as the second argument. No changes written.')
subprocess.run([node, '--check', str(target)], check=True)
backup = target.with_name(target.name + '.bak-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
backup.write_bytes(original)
try:
    target.write_text(source.replace(old, new, 1), encoding='utf-8')
    subprocess.run([node, '--check', str(target)], check=True)
except BaseException:
    target.write_bytes(original)
    print('Patch failed; original file restored.', file=sys.stderr)
    raise
print('Updated:', target)
print('Backup:', backup)
