import os
import csv
import asyncio
import asyncpg
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME'),
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Inserting customer IDs from the CSV file customer_data.csv having the following columns:
    # ID, portal, phone, email, customer_id
    with open('customer_data.csv', 'r') as file:
        reader = csv.DictReader(file)
        async with pool.acquire() as connection:
            for row in reader:
                print('Mapping wl-id: %s to lead_squared_id: %s' % (int(row['ID']) - 9408, row['customer_id']))
                q = '''
                    UPDATE eg_whitelabel_clients
                    SET lead_squared_customer_id = $1
                    WHERE ID = $2;
                    '''
                await connection.execute(q, int(row['customer_id']), int(row['ID']) - 9408)
    print('All customer IDs have been inserted.')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
