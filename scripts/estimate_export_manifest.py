"""Read-only source export measurement. Never calls Node or Dropbox."""
import argparse
import ast
import asyncio
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import time
from decimal import Decimal

ROOT = Path(__file__).resolve().parents[1]
DATASET_KEYS = ('users', 'test_series', 'video_courses', 'live_classes', 'e_library')

def source_helpers():
    # Read the self-contained handler without importing legacy application startup.
    path = ROOT / 'handlers/wl_admin.py'
    tree = ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
    selected = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == 'WLAdminContentExport')
    namespace = {'BaseHandler': object, 'userAccessByRole': lambda method: method}
    module = ast.Module(body=[selected], type_ignores=[])
    exec(compile(module, str(path), 'exec'), namespace)
    handler = namespace['WLAdminContentExport']
    return {'DATASETS': handler.DATASETS, 'MEDIA_QUERIES': handler.MEDIA_QUERIES,
            'ExportError': handler.ExportError, 'structured_query': handler._structured_query,
            'handler_class': handler}


class ManifestWriter:
    def __init__(self, path, limit):
        self.handle = os.fdopen(os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb')
        self.limit = limit
        self.size = 0
        self.digest = hashlib.sha256()

    def write(self, data):
        if self.size + len(data) > self.limit:
            raise RuntimeError('Manifest exceeds --max-manifest-bytes')
        self.handle.write(data)
        self.size += len(data)
        self.digest.update(data)

    def close(self):
        if not self.handle.closed:
            self.handle.flush()
            os.fsync(self.handle.fileno())
            self.handle.close()


async def build_manifest(connection, dataset, client_id, path, max_bytes, max_records):
    helpers = source_helpers()
    writer = ManifestWriter(path, max_bytes)
    records = 0
    reported_media_mb = Decimal('0')
    start = time.monotonic()
    try:
        writer.write(b'[')
        async with connection.transaction(isolation='repeatable_read', readonly=True):
            if dataset in helpers['MEDIA_QUERIES']:
                query, arguments = helpers['MEDIA_QUERIES'][dataset], [client_id]
            else:
                query, arguments = helpers['structured_query'](dataset, client_id)
            query = 'SELECT row_to_json(record)::text AS export_record FROM (' + query + ') record'
            async for row in connection.cursor(query, *arguments, prefetch=50):
                if records >= max_records:
                    raise RuntimeError('Manifest exceeds --max-records')
                raw = row['export_record']
                if records:
                    writer.write(b',')
                writer.write(raw.encode('utf-8'))
                records += 1
                if dataset in helpers['MEDIA_QUERIES']:
                    item = json.loads(raw, parse_float=Decimal)
                    reported_media_mb += Decimal(str(item.get('dropbox_file_size') or 0))
        writer.write(b']')
    finally:
        writer.close()
    return {
        'client_id': client_id, 'dataset_key': dataset,
        'format': 'UTF-8 JSON array, exact SQL rows',
        'source_record_count': records, 'manifest_bytes': writer.size,
        'manifest_mib': round(writer.size / 1048576, 3),
        'manifest_sha256': writer.digest.hexdigest(),
        'referenced_media_mb': float(reported_media_mb) if dataset in helpers['MEDIA_QUERIES'] else None,
        'elapsed_seconds': round(time.monotonic() - start, 3),
        'notes': 'Query values are unchanged. Reported sizes are DB values in MB, not live Dropbox sizes.'
    }


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--client-id', type=int, required=True)
    parser.add_argument('--dataset', choices=DATASET_KEYS, default='video_courses',
                        help='Dataset to measure; defaults to video_courses')
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env')
    parser.add_argument('--output-dir', type=Path, help='Parent directory; creates a unique private subdirectory')
    parser.add_argument('--timeout-seconds', type=int, default=1800)
    parser.add_argument('--max-manifest-bytes', type=int, default=1073741824,
                        help='Local file cap; default 1 GiB, not an API upload setting')
    parser.add_argument('--max-records', type=int, default=1000000)
    args = parser.parse_args()
    if args.client_id < 0 or min(args.timeout_seconds, args.max_manifest_bytes, args.max_records) < 1:
        parser.error('Client ID must be nonnegative; limits must be positive')
    return args


async def run(args):
    import asyncpg
    from dotenv import load_dotenv
    if not args.env_file.is_file():
        raise RuntimeError('Environment file does not exist')
    # Existing environment takes precedence, matching settings.py's load_dotenv().
    load_dotenv(str(args.env_file))
    required = ('DB_USER', 'DB_PASS', 'DB_HOST', 'DB_NAME', 'DB_PORT')
    if any(not os.getenv(key) for key in required):
        raise RuntimeError('Missing DB_* configuration for Tornado source database')
    if args.output_dir:
        args.output_dir.mkdir(parents=True, exist_ok=True)
    directory = Path(tempfile.mkdtemp(prefix='export-manifest-',
                                    dir=str(args.output_dir) if args.output_dir else None))
    manifest = directory / 'manifest.json'
    connection = None
    try:
        print('Reading Tornado source database; no export job or Dropbox request will be created.', flush=True)
        connection = await asyncpg.connect(
            host=os.environ['DB_HOST'], port=int(os.environ['DB_PORT']),
            user=os.environ['DB_USER'], password=os.environ['DB_PASS'],
            database=os.environ['DB_NAME'], timeout=15,
            server_settings={'default_transaction_read_only': 'on',
                             'application_name': 'export_manifest_measurement'})
        summary = await asyncio.wait_for(build_manifest(
            connection, args.dataset, args.client_id, manifest,
            args.max_manifest_bytes, args.max_records), args.timeout_seconds)
        if manifest.stat().st_size != summary['manifest_bytes']:
            raise RuntimeError('Manifest file size mismatch')
        summary['manifest_path'] = str(manifest.resolve())
        summary_path = directory / 'summary.json'
        with os.fdopen(os.open(str(summary_path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w',
                       encoding='utf-8') as handle:
            json.dump(summary, handle, indent=2, ensure_ascii=False)
            handle.write('\n')
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        print('Summary saved to: {}'.format(summary_path))
    except BaseException:
        # Only this invocation's newly created output, never an existing export directory.
        if manifest.exists():
            manifest.unlink()
        if directory.exists() and not any(directory.iterdir()):
            directory.rmdir()
        raise
    finally:
        if connection is not None:
            await connection.close()


if __name__ == '__main__':
    args = arguments()
    os.umask(0o077)
    try:
        asyncio.get_event_loop().run_until_complete(run(args))
    except KeyboardInterrupt:
        print('Cancelled.', file=sys.stderr)
        sys.exit(130)
    except Exception as error:
        # Do not print exception bodies or tracebacks: they can contain source values/credentials.
        code = getattr(error, 'sqlstate', None)
        print('Measurement failed: {}{}'.format(type(error).__name__,
              ' (SQLSTATE {})'.format(code) if code else ''), file=sys.stderr)
        if isinstance(error, RuntimeError):
            print(str(error), file=sys.stderr)
        sys.exit(1)
