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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = 'SELECT ID AS book_id, cover_page_data FROM eg_book_details;'
        db_result_cover_page_data = await connection.fetch(q)

    eg_book_details_update_list = []
    for row in db_result_cover_page_data:
        cover_page_data = escape.json_decode(row['cover_page_data'])
        book_lang = 1
        if cover_page_data.get('book_lang'):
            book_lang = cover_page_data.get('book_lang')
            del cover_page_data['book_lang']
        eg_book_details_update_list.append([row['book_id'], book_lang, escape.json_encode(cover_page_data)])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_book_details
                ADD COLUMN book_lang INTEGER;
                '''
            await connection.execute(q)

            q = '''
                UPDATE eg_book_details
                SET book_lang = $2, cover_page_data = $3
                WHERE ID = $1;
                '''
            await connection.executemany(q, eg_book_details_update_list)

            q = '''
                ALTER TABLE eg_book_details
                ALTER COLUMN book_lang SET NOT NULL;
                '''
            await connection.execute(q)

            print('Done')



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())