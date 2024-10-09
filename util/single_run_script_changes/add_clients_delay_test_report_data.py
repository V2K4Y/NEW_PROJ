import os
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    show_test_report_client_id_with_delay_time = {28: "15 DAYS", 558: "1 DAY", 2575: "1 DAY", 3574: "1 DAY", 4929: "3 HOURS"}
    async with pool.acquire() as connection:
        async with connection.transaction():
            for client_id, delay_time in show_test_report_client_id_with_delay_time.items():
                q = "INSERT INTO eg_whitelabel_client_features (client_id,  meta_key, meta_value) VALUES ($1, 'ft_allow_test_report_delay', $2);"
                await connection.execute(q, client_id, delay_time)
    print(">>> ft_allow_test_report_delay delay test report time inserted successfully.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())