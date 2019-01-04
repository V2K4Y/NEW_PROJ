'''
This utillity is a dirtry fix for the 0.875 rem that was automatically, getting injected into the qdata from
the trumbowyg editor.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json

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


def check_key(key_to_remove, data, iid):
    if key_to_remove in data:
        print('  >> Occurs:', iid)
    else:
        print('  >> Absent:', iid)


async def main(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests ORDER BY ID;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]
            batch_size, N = 500, len(L5_ids)
            key_to_remove = r'font-size: 0.875rem;'
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    # 1. Load
                    qdata = L5['qdata']
                    answer = L5['answer']
                    # 2. Clean
                    qdata_cleaned = qdata.replace(key_to_remove, '')
                    answer_cleaned = answer.replace(key_to_remove, '')
                    # 3. Verify JSON
                    json.loads(qdata_cleaned)
                    json.loads(answer_cleaned)
                    if qdata != qdata_cleaned:
                        # For "qdata"
                        print("QDATA", " "*20)
                        check_key(key_to_remove, qdata, L5['id'])
                        check_key(key_to_remove, qdata_cleaned, L5['id'])
                    if answer != answer_cleaned:
                        # For "answer"
                        print("ANSWERS", " "*20)
                        check_key(key_to_remove, answer, L5['id'])
                        check_key(key_to_remove, answer_cleaned, L5['id'])
                    # 4. Update database
                    if (qdata != qdata_cleaned or answer != answer_cleaned) and db_commit:
                        q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                        await connection.execute(q, qdata_cleaned, answer_cleaned, L5['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))