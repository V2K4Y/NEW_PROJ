'''
This utility is to fix the primary key getting out of sequence after massive imports
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy
import pickle, sys, re
from asyncpg.exceptions import ObjectNotInPrerequisiteStateError

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def fix_sequence(connection, table_name, col_name, seq_name):
    q = "SELECT MAX(%s) FROM %s;" % (col_name, table_name)
    true_max_id = await connection.fetchval(q)
    q = "SELECT nextval('%s');" % seq_name
    curr_max_id = await connection.fetchval(q)
    if true_max_id and true_max_id > curr_max_id:
        if 1:
            print("UNMATCH:", table_name, '-->', true_max_id, ' :: ', curr_max_id)
        else:
            q = "SELECT setval('%s', (SELECT MAX(%s) FROM %s)+1);" % (seq_name, col_name, table_name)
            await connection.execute(q)
            print('Fixed table:', table_name)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;"
            tables = await connection.fetch(q)
    
        for t in tables:
            async with connection.transaction():
                q = '''
                SELECT a.attname AS field, format_type(a.atttypid, a.atttypmod) AS full_type, d.adsrc AS
                default, a.attnotnull::int, col_description(c.oid, a.attnum) AS comment
                FROM pg_class c
                JOIN pg_namespace n ON c.relnamespace = n.oid
                JOIN pg_attribute a ON c.oid = a.attrelid
                LEFT JOIN pg_attrdef d ON c.oid = d.adrelid AND a.attnum = d.adnum
                WHERE c.relname = $1
                AND n.nspname = current_schema()
                AND NOT a.attisdropped
                AND a.attnum > 0
                ORDER BY a.attnum;
                '''
                res = await connection.fetch(q, t['table_name'])
                id_exists = False
                sequence_exists = None
                for row in res:
                    if row['field'] == 'id':
                        id_exists = True
                        if row['default'] and 'nextval(' in row['default']:
                            sequence_exists = re.search(r"'([\w.]+)'", row['default'])
                        break
                if id_exists and sequence_exists:
                    table_name = t['table_name']
                    col_name = 'id'
                    seq_name = sequence_exists.group(1).replace('public.', '')
                    await fix_sequence(connection, table_name, col_name, seq_name)
                    #print(' >> Fixed:', table_name)
                else:
                    pass

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
