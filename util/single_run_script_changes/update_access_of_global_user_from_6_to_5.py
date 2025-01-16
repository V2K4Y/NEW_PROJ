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
    # 42  Swati Singh
    # 122 Ankit Singh
    # 46  Sonali Saxena
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_global_users WHERE access_level = $1 AND ID != ALL($2::INT[]);"
        db_result_global_user_ids = await connection.fetch(q, 6, [42, 46, 122])
        global_user_ids_list_with_access_level = [[5, _['id']] for _ in db_result_global_user_ids]
        async with connection.transaction():
            # updating acsess level from 6 to 5
            q = '''
                UPDATE eg_global_users
                SET access_level = $1
                WHERE ID = $2;
                '''
            await connection.executemany(q, global_user_ids_list_with_access_level)

    print(">> Access level updated")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())