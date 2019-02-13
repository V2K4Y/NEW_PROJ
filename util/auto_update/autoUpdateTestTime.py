'''
This utility is used because the task of summing up individual section timing and sending the right value of duration,
for tests that support it was taken care of by Javascript.
And certain import jobs, miss that aspect while carrying their bulk operations.
Below utility fixes that data by updating the total timing whenever required.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Get test data
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]

    ###############################################
    # SET BATCH SIZE (As we remove connection after each batch, the chances for any simultaneous loss by user input is reduced)
    batch_size, N = 100, len(L5_ids)
    ###############################################

    # Update test timing details
    for st_idx in range(0, len(L5_ids), batch_size):
        async with pool.acquire() as connection:
            async with connection.transaction():
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ET.ID, ET.qdata, ET.duration, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ET.ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    qdata = json.loads(L5['qdata'])
                    if qdata['sec_timing']:
                        # Only allow for sectional timing cases
                        total_duration = 0
                        for sec in qdata['sec_details']:
                            total_duration += int(sec['sec_time'])
                        # This is because of a bug. The pending schema change of converting it into integer is to be made sure in Android and Angular implementations.
                        total_duration = str(total_duration)
                        if qdata['test_time'] != total_duration or L5['duration'] != total_duration:
                            print('>> Update needed for test ID: %s with origin_source: %s | Time Change: (%s, %s) --> %s' % (L5['id'], L5['origin_source'], repr(L5['duration']), repr(qdata['test_time']), repr(total_duration)))
                            qdata['test_time'] = total_duration
                            if db_commit:
                                # Update DB
                                qdata = json.dumps(qdata)
                                q = "UPDATE eg_tests SET qdata=$1, duration=$2 WHERE ID=$3;"
                                await connection.execute(q, qdata, total_duration, L5['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))