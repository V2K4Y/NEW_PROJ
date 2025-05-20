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
    '''
    Script used to update the existing JEE MAIN / ADVANCE L2 quiz duration.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    target_l2_id = 290
    quiz_duration = 3000

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_quizes
                SET duration = $1
                WHERE l2_id = $2;
                '''
            await connection.execute(q, quiz_duration, target_l2_id)

    print(">>> JEE MAIN / ADVANCE L2 quiz duration updated successfully.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())