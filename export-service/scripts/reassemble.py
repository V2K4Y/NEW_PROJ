"""Run on extracted ZIP parts. Group segments/fragments by their logical exported name."""
import argparse
from pathlib import Path
import re
import shutil

parser = argparse.ArgumentParser()
parser.add_argument('extracted_directory', type=Path)
args = parser.parse_args()
root = args.extracted_directory.resolve(strict=True)
groups = {}
for file in root.rglob('*'):
    if not file.is_file() or file.is_symlink():
        continue
    media = re.match(r'^(.*)\.segment-(\d+)$', file.name)
    structured = re.match(r'^[0-9a-f-]{36}-(.*\.ndjson)\.fragment-(\d+)$', file.name)
    match = media or structured
    if match:
        target = file.parent / match.group(1)
        groups.setdefault(target, []).append((int(match.group(2)), file))
for target, pieces in groups.items():
    if target.exists():
        raise RuntimeError('Output already exists: ' + str(target))
    ordered = sorted(pieces)
    if [number for number, _ in ordered] != list(range(1, len(ordered) + 1)):
        raise RuntimeError('Missing or duplicate segment: ' + str(target))
    with target.open('xb') as output:
        for _, file in ordered:
            with file.open('rb') as source:
                shutil.copyfileobj(source, output, 1024 * 1024)
    print(target)
