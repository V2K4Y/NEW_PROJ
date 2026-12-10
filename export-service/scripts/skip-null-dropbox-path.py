"""Apply the null-path fix without replacing other remote repository changes."""
from pathlib import Path
from datetime import datetime, timezone
import subprocess
import shutil
import sys

target = Path(sys.argv[1] if len(sys.argv) > 1 else '/opt/export-service/src/repositories.js')
source = target.read_text(encoding='utf-8')
marker = '// Null Dropbox paths are intentionally skipped before media validation.'
if marker in source:
    print('Null-path fix is already installed.')
    sys.exit(0)

changes = [
    ("export function validateFile(file) {", """// Null Dropbox paths are intentionally skipped before media validation.
export function skipNullDropboxPath(file) {
  return file !== null && typeof file === 'object' && !Array.isArray(file) &&
    file.dropbox_file_path === null;
}
export function validateFile(file) {"""),
    ("export function mediaRow(file, dataset, recordIndex) {", """export function mediaRow(file, dataset, recordIndex) {
  if (skipNullDropboxPath(file)) return null;"""),
    ("  if (body.manifest_format !== 'sql_rows_json') { yield* mediaRecords(filename); return; }", """  if (body.manifest_format !== 'sql_rows_json') {
    for await (const file of mediaRecords(filename)) {
      yield skipNullDropboxPath(file) ? null : file;
    }
    return;
  }"""),
    ("      validateFileAt(file, ++records);", """      records++;
      if (file === null) continue;
      validateFileAt(file, records);"""),
    ("          records++;\n          const inserted = await this.insertFile", """          records++;
          if (file === null) continue;
          const inserted = await this.insertFile"""),
    ("    body.files.forEach(validateFile);", "    body.files.filter(file => !skipNullDropboxPath(file)).forEach(validateFile);"),
    ("      for (const file of body.files) {", """      for (const file of body.files) {
        if (skipNullDropboxPath(file)) continue;"""),
    ("        for (const file of body.files) {", """        for (const file of body.files) {
          if (skipNullDropboxPath(file)) continue;"""),
]

# Check all anchors against the original before making any filesystem changes.
for old, new in changes:
    # Match whole lines to distinguish the create and chunk loops.
    if ('\n' + source).count('\n' + old) != 1:
        raise SystemExit('Source differs from expected version; no changes written: ' + old)
updated = source
for old, new in changes:
    updated = ('\n' + updated).replace('\n' + old, '\n' + new, 1)[1:]

# systemd uses /opt/node/bin/node, which sudo's secure PATH may omit.
node = (sys.argv[2] if len(sys.argv) > 2 else
        '/opt/node/bin/node' if Path('/opt/node/bin/node').is_file() else
        shutil.which('node'))
if not node:
    raise SystemExit('Node.js not found; no changes written. Pass its full path as the second argument.')
try:
    subprocess.run([node, '--check', str(target)], check=True)
except (OSError, subprocess.CalledProcessError) as error:
    raise SystemExit('Node preflight failed; no changes written: ' + str(error))

backup = target.with_name(target.name + '.bak-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
backup.write_bytes(target.read_bytes())
try:
    target.write_text(updated, encoding='utf-8')
    subprocess.run([node, '--check', str(target)], check=True)
except BaseException:
    target.write_bytes(backup.read_bytes())
    print('Patch failed; original file restored.', file=sys.stderr)
    raise
print('Updated:', target)
print('Backup:', backup)
