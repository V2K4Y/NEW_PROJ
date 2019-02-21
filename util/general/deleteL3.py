from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio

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

async def deleteL5ids(connection, L5_ids):
    async with connection.transaction():
        for L5_id in L5_ids:
            # Delete the test traces for all whitelabel clients
            wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = "DELETE FROM eg_%s_ranker WHERE test_id = $1;" % wlc['id']
                await connection.execute(q, L5_id)
                q = "DELETE FROM eg_%s_test_session WHERE test_id = $1;" % wlc['id']
                await connection.execute(q, L5_id)
                q = "DELETE FROM eg_%s_user_report WHERE test_id = $1;" % wlc['id']
                await connection.execute(q, L5_id)
            # Delete test
            q = "DELETE FROM eg_test_meta WHERE ID = $1;"
            await connection.execute(q, L5_id)
            q = "DELETE FROM eg_tests WHERE ID = $1;"
            await connection.execute(q, L5_id)


async def main():
    L3_id = 0

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get all the clients
            wl_clients = [_['id'] for _ in  await connection.fetch("SELECT ID FROM eg_whitelabel_clients;")]
            # Get all the L4_ids to delete
            q = "SELECT ID FROM eg_sections WHERE level=4 AND parent_id=$1;"
            L4_ids = [_['id'] for _ in await connection.fetch(q, L3_id)]
            # Get all the L5 ids to delete
            q = "SELECT ID FROM eg_tests WHERE section_id = ANY($1::int[]);"
            L5_ids = [_['id'] for _ in await connection.fetch(q, L4_ids)]
            for wl_id in wl_clients:
                # Delete the ranker reports for those L5s tests given by client
                q = "DELETE FROM eg_%s_ranker WHERE test_id = ANY($1::int[]);" % wl_id
                await connection.execute(q, L5_ids)
                # Delete the test session for those L5s tests given by client
                q = "DELETE FROM eg_%s_test_session WHERE test_id = ANY($1::int[]);" % wl_id
                await connection.execute(q, L5_ids)
                # Delete the user report for those L5s tests given by client
                q = "DELETE FROM eg_%s_user_report WHERE test_id = ANY($1::int[]);" % wl_id
                await connection.execute(q, L5_ids)
                # Delete any question reported by the user
                q = "DELETE FROM eg_%s_report_question WHERE test_id = ANY($1::int[]);" % wl_id
                await connection.execute(q, L5_ids)
                # Delete L4s imported by client
                q = "DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]);" % wl_id
                await connection.execute(q, L4_ids)
                # Delete L3 imported by client
                q = "DELETE FROM eg_%s_section_subscription WHERE ID=$1;" % wl_id
                await connection.execute(q, L3_id)
            # Delete L5s from global table
            q = "DELETE FROM eg_test_meta WHERE ID = ANY($1::int[]);"
            await connection.execute(q, L5_ids)
            q = "DELETE FROM eg_tests WHERE ID = ANY($1::int[]);"
            await connection.execute(q, L5_ids)
            # Delete L3 and L4s from global table
            q = "DELETE FROM eg_sections WHERE ID = ANY($1::int[]);"
            await connection.execute(q, L4_ids + [L3_id])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
