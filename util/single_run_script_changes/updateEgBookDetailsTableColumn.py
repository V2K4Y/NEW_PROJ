import os, re
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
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
        # Getting Book Id and ISBN
        q = "SELECT ID,isbn FROM eg_book_details WHERE isbn IS NOT NULL;"
        book_id_isbn_list = await connection.fetch(q)
    
    book_id_isbn_map_list = list()
    for _ in book_id_isbn_list:
        isbn_no = re.sub('[^0-9]', '', _['isbn'])
        isbn_no = None if isbn_no in ['97881944615020', '978929292923'] or len(isbn_no) != 13 else isbn_no
        book_id_isbn_map_list.append([isbn_no, _['id']])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Remove NOT NULL
            q = "ALTER TABLE eg_book_details ALTER COLUMN isbn DROP NOT NULL;"
            await connection.execute(q)

            # Remove Invalid ISBN
            q = "UPDATE eg_book_details SET isbn = $1 WHERE ID = $2;"
            await connection.executemany(q, book_id_isbn_map_list)

            # Add UNIQUE Constraint
            q = "ALTER TABLE eg_book_details ADD UNIQUE (isbn);"
            await connection.execute(q)

            # Change column size
            q = "ALTER TABLE eg_book_details ALTER COLUMN isbn TYPE VARCHAR(13);"
            await connection.execute(q)

            # Add Constraint for isbn column
            q = "ALTER TABLE eg_book_details ADD CONSTRAINT eg_book_details_isbn_minimum_length CHECK(LENGTH(isbn) = 13);"
            await connection.execute(q)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())