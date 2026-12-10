"""Read local Tornado preparation state without importing/starting the application."""
import argparse
import json
import os
from pathlib import Path
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--client-id', type=int, required=True)
parser.add_argument('--root', type=Path,
                    default=Path(os.getenv('EXPORT_PREPARATION_ROOT',
                                           str(Path(tempfile.gettempdir()) / 'shaman-export-preparations'))))
args = parser.parse_args()
if args.client_id < 0:
    parser.error('Client ID must be nonnegative')
path = args.root / ('client-{}.json'.format(args.client_id))
if not path.exists():
    print('No local preparation state for this client.')
else:
    with path.open(encoding='utf-8') as handle:
        state = json.load(handle)
    fields = ('request_id', 'dataset', 'phase', 'pid', 'created_at', 'updated_at', 'manifest_bytes',
              'source_record_count', 'source_bytes', 'export_id', 'failure_reason', 'manifest_sha256',
              'error_code', 'error_stage', 'http_status', 'field', 'reason', 'record_index')
    print(json.dumps({key: state.get(key) for key in fields}, indent=2))
    manifest = Path(state['manifest_path'])
    print('Retained manifest path:', manifest)
    print('Current local spool bytes:', manifest.stat().st_size if manifest.is_file() else 0)
