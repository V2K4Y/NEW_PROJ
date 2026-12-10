"""Export Shaman portal contact emails to CSV. Python 3.5 compatible.

Usage: python scripts/export_client_contact_emails.py
Finds Shaman's .env above the script and reads its DB_* settings.
The only database operation is SELECT; this script never sends email.
"""

import argparse
import asyncio
import csv
import json
import os
import sys

import asyncpg
from dotenv import load_dotenv


def find_env_file():
    directory = os.path.dirname(os.path.abspath(__file__))
    for _ in range(5):
        candidate = os.path.join(directory, '.env')
        if os.path.isfile(candidate):
            return candidate
        parent = os.path.dirname(directory)
        if parent == directory:
            break
        directory = parent
    return None


def db_config():
    dotenv_path = find_env_file()
    if dotenv_path:
        load_dotenv(dotenv_path)
        print('Loaded Shaman environment:', dotenv_path)
    else:
        print('No .env found above script; checking process environment')

    missing = [name for name in ('DB_USER', 'DB_PASS', 'DB_HOST', 'DB_NAME')
               if not os.getenv(name)]
    if missing:
        raise RuntimeError('Missing DB settings: ' + ', '.join(missing))
    return {
        'user': os.getenv('DB_USER'),
        'password': os.getenv('DB_PASS'),
        'host': os.getenv('DB_HOST'),
        'database': os.getenv('DB_NAME'),
        'port': int(os.getenv('DB_PORT', '5432'))
    }


QUERY = '''
SELECT c.id AS client_id,
       c.domain,
       btrim(m.meta_value) AS email,
       owner.meta_value AS owner_details
FROM eg_whitelabel_clients AS c
JOIN eg_whitelabel_client_meta AS m
  ON m.client_id = c.id
LEFT JOIN eg_whitelabel_client_meta AS owner
  ON owner.client_id = c.id AND owner.meta_key = 'json_owner_details'
WHERE m.meta_key = 'contact_email'
  AND btrim(m.meta_value) <> ''
ORDER BY c.id
'''


def owner_first_name(owner_details):
    if not owner_details:
        return ''
    try:
        owner = json.loads(owner_details)
    except (TypeError, ValueError):
        return ''
    if not isinstance(owner, dict):
        return ''
    name = owner.get('name')
    if not isinstance(name, str):
        return ''
    pieces = name.strip().split()
    return pieces[0] if pieces else ''


async def export_contacts(output_path):
    config = db_config()
    pool = await asyncpg.create_pool(min_size=1, max_size=1, **config)
    try:
        async with pool.acquire() as connection:
            rows = await connection.fetch(QUERY)
    finally:
        await pool.close()

    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    fd = os.open(output_path, flags, 0o600)
    named_contacts = 0
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='') as target:
            writer = csv.writer(target)
            writer.writerow(('client_id', 'domain', 'email', 'first_name'))
            for row in rows:
                first_name = owner_first_name(row['owner_details'])
                if first_name:
                    named_contacts += 1
                writer.writerow((row['client_id'], row['domain'], row['email'],
                                 first_name))
    except Exception:
        os.unlink(output_path)
        raise

    print('Contact email rows:', len(rows))
    print('Owner first names populated:', named_contacts)
    print('CSV:', os.path.abspath(output_path))
    print('Review addresses and first_name before using the mailing script.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',
                        default=os.path.join(os.path.expanduser('~'),
                                             'client-contacts.csv'),
                        help='New CSV path; existing files are not overwritten')
    args = parser.parse_args()
    try:
        loop = asyncio.get_event_loop()
        loop.run_until_complete(export_contacts(args.output))
    except Exception as error:
        print('Export failed: {}: {}'.format(type(error).__name__, error),
              file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
