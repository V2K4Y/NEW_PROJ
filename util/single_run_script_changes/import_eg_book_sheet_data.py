import os, csv
from dotenv import load_dotenv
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
    file_path = "./Updated EG Books.csv"
    with open(file_path, "r", encoding="utf-8") as f:
        reader = csv.reader(f)
        csv_rows = [_ for _ in reader][3:]

    db_insert_data = []
    idx_book_id, idx_flipkart_pod_status = 3, 42

    for row in csv_rows:
        book_id, flipkart_pod_status = row[idx_book_id], row[idx_flipkart_pod_status]
        if not book_id or not flipkart_pod_status:
            continue

        book_id, flipkart_pod_status = int(book_id), flipkart_pod_status == 'Live'
        db_insert_data.append([flipkart_pod_status, book_id])
  
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_book_details SET flipkart_pod_status = $1 WHERE ID = $2;"
            await connection.executemany(q, db_insert_data)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())