import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    """
    Update value of total_question_count column in eg_test_meta table.
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get all L5 IDs
            L5_ids = await connection.fetch("SELECT ID FROM eg_tests ORDER BY ID;")

            batch_size, N = 100, len(L5_ids)

            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                curr_batch_L5_ids = L5_ids[st_idx : st_idx + batch_size]

                update_data = list()
                # Get tests data
                q = '''
                    SELECT ET.ID, ET.sect_data, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ET.ID = ANY($1::int[])
                    ORDER BY ET.ID;
                    '''
                tests_data = await connection.fetch(q, curr_batch_L5_ids)

                # Calculate total questions for all tests
                if tests_data:
                    for test in tests_data:
                        lang_supported = escape.json_decode(test['lang_supported'])
                        total_question_count = 0
                        sect_data = escape.json_decode(test['sect_data'])
                        for section in sect_data.values():
                            total_question_count += section['q_count'] * len(lang_supported)

                        update_data.append([total_question_count, test['id']])

                    # Update the calculated data of total questions.
                    q = "UPDATE eg_test_meta SET total_question_count = $1 WHERE ID = $2;"
                    await connection.executemany(q, update_data)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
