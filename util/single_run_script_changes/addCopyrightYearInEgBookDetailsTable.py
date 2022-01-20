import os
import csv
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    print(">> Gathering all book's extra book details")
    async with pool.acquire() as connection:
        q = 'SELECT ID, extra_book_details FROM eg_book_details ORDER BY ID;'
        db_result_extra_book_details = await connection.fetch(q)
    
    total_db_result_extra_book_details = len(db_result_extra_book_details)
    batch_size = 100
    for row_idx in range(0, total_db_result_extra_book_details, batch_size):
        curr_batch_rows = db_result_extra_book_details[row_idx : row_idx + batch_size]
        updated_extra_book_details_and_book_id_list = list()
        for row in curr_batch_rows:
            extra_book_details = escape.json_decode(row['extra_book_details']) if row['extra_book_details'] is not None else dict()
            extra_book_details['copyright_year'] = 2021
            new_extra_book_details = escape.json_encode(extra_book_details)
            updated_extra_book_details_and_book_id_list.append([row['id'], new_extra_book_details])

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_book_details SET extra_book_details = $2 WHERE ID = $1;"
                await connection.executemany(q, updated_extra_book_details_and_book_id_list)
        print('>> Updated: %s/%s' % ( (row_idx+ len(curr_batch_rows)), total_db_result_extra_book_details))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
