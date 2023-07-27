import os
from dotenv import load_dotenv
from tornado.web import escape
import asyncpg, asyncio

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        book_id_mapping_to_add_pyp_details_after_the_question = [1403, 1404, 1407, 1408, 1409, 1410, 1411, 1412, 1413]
        q = "SELECT ID, extra_book_details FROM eg_book_details WHERE ID = ANY($1::INT[])"
        db_result_extra_book_details = await connection.fetch(q, book_id_mapping_to_add_pyp_details_after_the_question)
        extra_book_details = []
        for row in db_result_extra_book_details:
            extra_book_detail = escape.json_decode(row['extra_book_details'])
            extra_book_detail['print_previous_year'] = 1
            extra_book_details.append([escape.json_encode(extra_book_detail), row['id']])
        async with connection.transaction():
            q = "UPDATE eg_book_details SET extra_book_details = $1 WHERE ID = $2"
            await connection.executemany(q, extra_book_details)
    print('Updated Successfully!')
    
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
