import os
from dotenv import load_dotenv
import asyncpg
import asyncio
import csv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)


    with open('coupons_group_data.csv', 'r', encoding='utf-8') as csvfile:
        file_reader = csv.reader(csvfile)
        updated_coupon_groups_list = [(row[1], row[2], int(row[0])) for row in file_reader]
        
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_coupon_groups
                SET group_name = $1, description = $2
                WHERE ID = $3;
                '''
            await connection.executemany(q, updated_coupon_groups_list)

    print(">>> Coupon groups name updated successfully.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
