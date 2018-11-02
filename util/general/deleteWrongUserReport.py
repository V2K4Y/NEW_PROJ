'''
The idea of this utility is to clean the user reports where some sections are missing.
It happened because while evaluating some answers, sections were missing due the "ID" & "name" havoc,
being used as key.

Thus sometimes what happens is in leaderboard, there are some section missing for comparison, which are present in test
given by current user. This script is thus use dto eliminate all such tests_report.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    DELETED = 0
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_user_report;"
            rids = [i['id'] for i in await connection.fetch(q)]

            for rid in rids:
                q = "SELECT ET.sect_data, EUR.report_insight FROM eg_user_report AS EUR INNER JOIN eg_tests AS ET ON ET.ID = EUR.test_id WHERE EUR.ID=$1;"
                res = await connection.fetchrow(q, rid)
                total_sections = len(json.loads(res['sect_data']).keys())
                captured_sections = len(json.loads(res['report_insight']).keys())

                if captured_sections != total_sections:
                    print("RID: %s\ncaptured_sections: %s\ntotal_sections: %s\n" % (rid, captured_sections, total_sections))
                    # Delete entry in "eg_ranker" to fulfil the foreign key constraint
                    q = "DELETE FROM eg_ranker WHERE report_id=$1;"
                    await connection.fetchval(q, rid)

                    # Delete entry in "eg_user_report"
                    q = "DELETE FROM eg_user_report WHERE ID=$1;"
                    await connection.execute(q, rid)

                    DELETED += 1

    print('Deleted:', DELETED)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
