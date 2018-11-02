from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json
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

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Select world visible packages. Because there will be packages whose names will be uniques. These are especially the special pass cases.
            q = "SELECT * FROM eg_exam_packages WHERE visibility=9;"
            packs = await connection.fetch(q)

            for pack in packs:
                # Get the L2_ids on which the package is applicable, so that description can be created properly.
                q = '''
                SELECT
                    L1.exam_name AS L1_name, L2.exam_name AS L2_name, EP.pack_name, EP.description, EP.price
                FROM
                    eg_examid_package_map AS EPM
                INNER JOIN
                    eg_exam_packages AS EP
                ON
                    EP.ID = EPM.package_id
                INNER JOIN
                    eg_exams AS L2
                ON
                    L2.ID = EPM.exam_id
                INNER JOIN
                    eg_exams AS L1
                ON
                    L1.ID = L2.parent_id
                WHERE
                    EPM.package_id = $1;
                '''
                L2_candidates = await connection.fetch(q, pack['id'])

                pack_name = L2_candidates[0]['l1_name']     # Initially keep the package name as L2 itself.
                description = "Buy the best online tests available for %s in the lowest price.%s"
                breakdown = ""

                ################
                # When L2_candidates are more than 1, we need to explicitly mention the breakdown for them.
                if len(L2_candidates) > 1:
                    breakdown = "<br>This will cover all the exams listed below:<br><ul>%s</ul>"
                    breakdown_candidates = ""
                    for L2 in L2_candidates:
                        breakdown_candidates += "<li>%s</li>" % L2['l2_name']
                    breakdown = breakdown % breakdown_candidates
                else:
                    # When we have only 1 candidate then the package name should correspond to L2 name itself instead of L1, so that its clear for the user.
                    # Also because there is just one package, no need for breakdown.
                    pack_name = L2_candidates[0]['l2_name']
                ################

                description = description % (pack_name, breakdown)

                # Either view or update in database
                if 1:
                    if L2_candidates[0]['description'] != description or L2_candidates[0]['pack_name'] != pack_name:
                        print('>> {0} | {1} | {2} | {3}'.format(L2_candidates[0]['l1_name'], L2_candidates[0]['l2_name'], L2_candidates[0]['pack_name'], L2_candidates[0]['price']))
                        print('{0}\n{1}\n--------\n{2}\n{3}\n==========\n'.format(repr(L2_candidates[0]['pack_name']), repr(L2_candidates[0]['description']), repr(pack_name), repr(description)))
                else:
                    q = "UPDATE eg_exam_packages SET pack_name=$1, description=$2 WHERE ID=$3;"
                    await connection.execute(q, pack_name, description, pack['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())