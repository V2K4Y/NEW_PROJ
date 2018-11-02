'''
The main idea behind this utility is to hide the L1 which have no child.
One of the proposed idea was to include a "visible" column in table "eg_exams" and then selectively update the query,
to show visible ones only.

But until caching is not implemented, I don't want to complicate the query which would be run in the main,
page thereby increasing load.
As of now, I am making those L1 as orphan, so that they don't appear in L0.
'''


from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
import asyncpg
import json
import asyncio
import json, pickle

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    orphan_count = 0
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT
                    L1.ID,
                    L1.exam_name,
                    COALESCE(L1x.total, 0) AS total
                FROM
                    eg_exams AS L1
                LEFT JOIN (
                    SELECT
                        L2.parent_id,
                        SUM(L3.total) AS total
                    FROM
                        eg_exams AS L2
                    INNER JOIN (
                        SELECT
                            L4.exam_id,
                            SUM(L5.total) AS total
                        FROM
                            eg_sections AS L4
                        INNER JOIN(
                            SELECT
                                section_id,
                                COUNT(*) AS total
                            FROM
                                eg_tests
                            GROUP BY
                                section_id
                        ) AS L5
                        ON
                            L4.ID = L5.section_id
                        GROUP BY
                            L4.exam_id
                    ) AS L3
                    ON
                        L2.ID = L3.exam_id
                    WHERE
                        L2.level=2
                    GROUP BY
                        L2.parent_id
                ) AS L1x
                ON
                    L1x.parent_id = L1.ID
                WHERE
                    L1.level=1
                ORDER BY
                    total, L1.exam_name;
            '''
            result = await connection.fetch(q)
            for res in result:
                if res['total'] == 0:
                    q = "UPDATE eg_exams SET parent_id=NULL WHERE ID=$1;"
                    await connection.execute(q, res['id'])
                    orphan_count += 1
    print('Orphan Count:', orphan_count)
    print('Total:', len(result))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
