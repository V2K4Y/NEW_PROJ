import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz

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
    last_date  = "08/Sep/2024 11:59:59 PM"
    last_date = datetime.strptime(last_date, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    async with pool.acquire() as connection:
        q = '''
            SELECT origin_wl_id, ARRAY_AGG(local_primary_key) AS transaction_id
            FROM all_wl_client_payment_transactions
            WHERE edugorilla_earning < 0 AND date_created > $1
            GROUP BY origin_wl_id;
            '''
        db_result_corrupted_data = await connection.fetch(q, last_date)
        async with connection.transaction():
            for client in db_result_corrupted_data:
                print(">>> Updating for client: ", client['origin_wl_id'])
                q = '''
                    UPDATE eg_%s_payment_transactions
                    SET amount = amount * 100
                    WHERE ID = ANY($1::INT[])
                    ''' % client['origin_wl_id']
                await connection.execute(q, client['transaction_id'])

    print(">>> Updated successfully")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())