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

    newly_structured_dob = list()
    async with pool.acquire() as connection:
        q = '''
            SELECT id, meta_value FROM eg_479_usermeta WHERE meta_key = $1;
            '''
        db_result = await connection.fetch(q, 'dob')
        for res in db_result :
            update_dob = res['meta_value'].split('T')[0]
            newly_structured_dob.append([res['id'], update_dob])

        async with connection.transaction():
            q = '''
                UPDATE eg_479_usermeta 
                SET meta_value = $2
                WHERE id = $1;
                '''
            await connection.executemany(q, newly_structured_dob)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())