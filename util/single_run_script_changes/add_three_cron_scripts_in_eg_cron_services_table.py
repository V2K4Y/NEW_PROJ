import os
from dotenv import load_dotenv
import asyncpg
import asyncio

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
        async with connection.transaction():
            # Insert 3 new cron service
            q = '''
                INSERT INTO eg_cron_services (script_name)
                VALUES ($1), ($2), ($3);
                '''
            await connection.execute(q, 'autoRemoveNotOwnedPackages.py', 'autoUpdateGlobalTransactionsTable.py', 'removeUnwantedLevels.py')
    print(">> eg_cron_services_log Table Altered to contain 3 new cron scipts!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
