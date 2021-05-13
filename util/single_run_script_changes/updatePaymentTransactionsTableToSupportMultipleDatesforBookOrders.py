from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    # Get all order dates for current book order and save them in a dictionary to update later in new column.
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, order_processed_date_book
            FROM eg_1_payment_transactions
            WHERE order_processed_date_book IS NOT NULL;
            '''
        db_result_order_processed_date_book_data = await connection.fetch(q)

    update_data_list = list()
    # Arrange data in list to use for executemany
    for row in db_result_order_processed_date_book_data:
        # We are giving key zero as the date in database is only for processed order date
        date_column_json = {0: row['order_processed_date_book'].strftime("%Y-%m-%d %H:%M:%S")}
        update_data_list.append([escape.json_encode(date_column_json), row['id']])
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Alter previous column of timestamp
            q = '''
                ALTER TABLE eg_1_payment_transactions
                    ALTER COLUMN order_processed_date_book TYPE TEXT;
                '''
            await connection.execute(q)
            # Add stored data in new column
            q = '''
                UPDATE eg_1_payment_transactions
                SET order_processed_date_book = $1
                WHERE ID = $2;
                '''
            await connection.executemany(q, update_data_list)
            q = '''
                ALTER TABLE eg_1_payment_transactions
                    RENAME COLUMN order_processed_date_book TO order_status_book_history;
                '''
            await connection.execute(q)
    print("Changed order_processed_date_book column to TEXT and updated data.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
