"""Validate raw-row JSON against an updated Node receiver; never create a job.

The legacy NDJSON receiver is incompatible with this request format.
"""
import argparse
import asyncio
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import types
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]


async def main():
    from dotenv import load_dotenv
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--summary', type=Path, required=True)
    parser.add_argument('--requester-id', type=int, default=1)
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env')
    args = parser.parse_args()
    if args.requester_id < 1:
        parser.error('requester-id must be positive')
    load_dotenv(str(args.env_file))
    summary = json.loads(args.summary.read_text(encoding='utf-8'))
    manifest = Path(summary['manifest_path'])
    digest = hashlib.sha256()
    with manifest.open('rb') as handle:
        for piece in iter(lambda: handle.read(131072), b''):
            digest.update(piece)
    if manifest.stat().st_size != summary['manifest_bytes'] or digest.hexdigest() != summary['manifest_sha256']:
        raise RuntimeError('Local manifest differs from its measurement summary')
    from estimate_export_manifest import source_helpers
    handler = source_helpers()['handler_class']()
    body = {'client_id': summary['client_id'], 'requester_id': args.requester_id,
            'requester_name': 'Manifest validation', 'requester_access_level': 5,
            'request_id': str(uuid4()), 'requested_at': datetime.now(timezone.utc).isoformat(),
            'dataset_key': summary['dataset_key'], 'manifest_bytes': summary['manifest_bytes'],
            'manifest_sha256': summary['manifest_sha256'], 'source_record_count': summary['source_record_count']}
    print('REQUEST_ID=' + body['request_id'], flush=True)
    try:
        result = await handler._request('/internal/exports/validate-upload', body, manifest.read_bytes())
        print(json.dumps(result, indent=2))
    except Exception as error:
        print(json.dumps({'result': 'FAIL', 'error_type': type(error).__name__,
                          'reason': str(error) if isinstance(error, handler.ExportError) else 'See export logs'}, indent=2))
        sys.exit(1)


if __name__ == '__main__':
    try:
        asyncio.get_event_loop().run_until_complete(main())
    except Exception as error:
        print('Validation failed:', type(error).__name__, file=sys.stderr)
        sys.exit(1)
