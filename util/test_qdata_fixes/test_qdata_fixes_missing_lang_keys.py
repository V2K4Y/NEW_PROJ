from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg
import json, time
import asyncio

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    json_dump = "json_missing_lang_key.json"
    if not exists(json_dump):
        pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

        insight = {'lang_key': [], 'missing_lang_key': []}
        last_update = 0
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID FROM eg_tests;"
                L5_ids = [_['id'] for _ in await connection.fetch(q)]
                for idx, l5id in enumerate(L5_ids):
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    qdata = json.loads(await connection.fetchval(q, l5id))

                    for sec in qdata['sec_details'][:1]:
                        for que in sec['sec_questions']:
                            if 'que' not in que:
                                insight['missing_lang_key'].append(l5id)
                            else:
                                insight['lang_key'].append(l5id)
                            break

                    if time.time() - last_update > 2:
                        print('Progress:', round((idx+1)/len(L5_ids)*100, 2), end='\r')
                        last_update = time.time()

        insight['lang_key'].sort()
        insight['missing_lang_key'].sort()

        with open(json_dump, 'w') as f:
            f.write(json.dumps(insight))
    else:
        with open(json_dump, 'r') as f:
            insight = json.loads(f.read())
        insight.pop('lang_key')
    print(insight)
    print('Missing qid:', len(insight['missing_lang_key']))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())