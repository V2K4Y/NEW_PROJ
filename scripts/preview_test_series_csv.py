"""Fetch one client test through the export query and render its local CSV preview."""
from __future__ import print_function

import argparse
import asyncio
import json
import os
from pathlib import Path
import subprocess
import tempfile

import asyncpg
from dotenv import load_dotenv


ROOT = Path(__file__).resolve().parents[1]
QUERY = '''SELECT ET.id AS test_id, ET.test_name, ET.section_id, ET.qdata, ET.answer,
    ET.sect_data, ET.sol_passage, ETM.custom_features, ETM.lang_supported,
    ETM.has_passage, ETM.has_sol_passage, ETM.total_question_count,
    ETM.visibility, ETM.date_created, ETM.origin_wl_id AS client_id
    FROM eg_tests ET JOIN eg_test_meta ETM ON ETM.id=ET.id
    WHERE ETM.origin_wl_id=$1 ORDER BY ET.id LIMIT 1'''


async def fetch(client_id):
    load_dotenv(str(ROOT / '.env'))
    connection = await asyncpg.connect(
        host=os.environ['DB_HOST'], port=int(os.environ['DB_PORT']),
        user=os.environ['DB_USER'], password=os.environ['DB_PASS'],
        database=os.environ['DB_NAME'], timeout=15,
        server_settings={'default_transaction_read_only': 'on',
                         'application_name': 'test_series_csv_preview'})
    try:
        async with connection.transaction(isolation='repeatable_read', readonly=True):
            row = await connection.fetchrow(QUERY, client_id)
            return dict(row) if row else None
    finally:
        await connection.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--client-id', type=int, default=1)
    parser.add_argument('--node', default='node')
    parser.add_argument('--output-dir', type=Path, default=ROOT / 'output' / 'test-series-preview')
    args = parser.parse_args()
    if args.client_id < 0:
        parser.error('Client ID must be nonnegative')
    row = asyncio.get_event_loop().run_until_complete(
        asyncio.wait_for(fetch(args.client_id), 20))
    if not row:
        raise RuntimeError('No Test Series rows found for client {}'.format(args.client_id))
    args.output_dir.mkdir(parents=True, exist_ok=True)
    output = Path(tempfile.mkdtemp(prefix='client-{}-test-{}-'.format(
        args.client_id, row['test_id']), dir=str(args.output_dir)))
    payload = json.dumps(row, default=str, ensure_ascii=False).encode('utf-8')
    process = subprocess.run([args.node, str(ROOT / 'export-service' / 'scripts' /
                                               'render-test-series-preview.js'), str(output)],
                             input=payload, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if process.returncode:
        raise RuntimeError('CSV render failed: {}'.format(process.stderr.decode('utf-8', 'replace')))
    print(process.stdout.decode('utf-8', 'replace'), end='')


if __name__ == '__main__':
    main()
