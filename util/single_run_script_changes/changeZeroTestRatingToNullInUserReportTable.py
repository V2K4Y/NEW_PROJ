import os, json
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        # Get all clients id
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

    for wlc in wl_clients:
        print("Update Test Rating for client", wlc['domain'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_%s_user_report SET test_rating=NULL, test_difficulty=NULL, test_comment=NULL WHERE test_rating=0;" % wlc['id']
                await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())