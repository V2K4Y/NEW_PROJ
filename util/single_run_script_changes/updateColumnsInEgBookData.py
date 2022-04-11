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
        q = '''
            SELECT ID, book_data_list
            FROM eg_book_details;
            '''
        db_result_book_data_list = await connection.fetch(q)

    eg_book_data_update_list = []
    for record in db_result_book_data_list:
        book_id = record['id']
        chapter_serial = 0
        if len(record['book_data_list']):
            book_data_list = escape.json_decode(record['book_data_list'])
            for l3_name in book_data_list:
                for test_id in book_data_list[l3_name]:
                    chapter_serial += 1
                    supported_lang = book_data_list[l3_name][test_id]['supported_lang']
                    eg_book_data_update_list.append([book_id, int(test_id), int(supported_lang), chapter_serial])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_book_data 
                ADD COLUMN supported_lang INTEGER,
                ADD COLUMN chapter_serial INTEGER;
                '''
            await connection.execute(q)

            q = '''
                UPDATE eg_book_data
                SET supported_lang = $3, chapter_serial = $4
                WHERE book_id = $1 AND test_id = $2;
                '''
            await connection.executemany(q, eg_book_data_update_list)

            # Due to older architecture some books have book_data_list empty in eg_book_details hence record of those books are being deleted from eg_book_data.
            q = '''
                DELETE FROM eg_book_data
                WHERE book_id IN (SELECT ID FROM eg_book_details WHERE book_data_list = '');
                '''
            await connection.execute(q)

            q = '''
                ALTER TABLE eg_book_data 
                ALTER COLUMN supported_lang SET NOT NULL,
                ALTER COLUMN chapter_serial SET NOT NULL;
                '''
            await connection.execute(q)

            q = "ALTER TABLE eg_book_details DROP COLUMN book_data_list;"
            await connection.execute(q)

            print('Done')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())