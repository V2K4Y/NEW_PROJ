from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
from tornado import escape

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # Get all client IDs
        wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")

        # Get sect_data to create max mark insight of tests
        q = '''
            SELECT L5.ID, L5.sect_data
            FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ETM.visibility = 9;
            '''
        db_result_tests_for_client = await connection.fetch(q)
        print('>> All test data fetched')

    # Create dict of test id and max mark
    test_insight = dict()
    for db_row in db_result_tests_for_client:
        sect_data = escape.json_decode(db_row['sect_data'])
        max_marks = 0
        for value in sect_data.values():
            max_marks += value['max_marks']
        test_insight[db_row['id']] = max_marks
    print('>> Max marks insight created')

    for wlc in wl_clients:
        print('>> Checking corrupted data for client:', wlc['id'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                # Get the test ids that have been attempted for the current client so that we can skip running queries for tests which have not been attempted
                q = "SELECT DISTINCT(test_id) FROM eg_%s_user_report;" % wlc['id']
                attempted_test_ids = {_['test_id'] for _ in await connection.fetch(q)}

                # Check if any test has more marks in report page
                for test_id, max_mark in test_insight.items():
                    # Ignore not attempted test
                    if test_id not in attempted_test_ids:
                        continue
                    # Check & delete if the attempted test is corrupted
                    q = "SELECT ID FROM eg_%s_user_report WHERE test_id = $1 AND marks_scored > $2;" % wlc['id']
                    corrupted_reports_for_given_test = await connection.fetch(q, test_id, max_mark)
                    if corrupted_reports_for_given_test:
                        print('>> Total corrupted report found in test id %s:' % test_id, len(corrupted_reports_for_given_test))
                        if 0:
                            for db_report in corrupted_reports_for_given_test:
                                print('  | Deleting corrupted report id:', db_report['id'])
                                # Delete the report from local ranker table
                                q = "DELETE FROM eg_%s_ranker WHERE report_id = $1;" % wlc['id']
                                await connection.execute(q, db_report['id'])
                                # Delete report from global ranker table
                                q = "DELETE FROM eg_whitelabel_client_user_global_ranking WHERE report_id = $1 AND origin_wl_id = $2;"
                                await connection.execute(q, db_report['id'], wlc['id'])
                                # Delete the report from local table
                                q = "DELETE FROM eg_%s_user_report WHERE ID = $1;" % wlc['id']
                                await connection.execute(q, db_report['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())