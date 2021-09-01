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

    async with pool.acquire() as connection:
        async with connection.transaction():
            # add sol_passage in eg_tests to store passages for explanation
            q = '''
                ALTER TABLE eg_tests
                ADD sol_passage TEXT;
                ''' 
            await connection.execute(q)
            # add has_sol_passage in eg_test_meta to store sol_passages is present in test or not 
            q = '''
                ALTER TABLE eg_test_meta
                ADD has_sol_passage BOOLEAN NOT NULL DEFAULT FALSE;
                ''' 
            await connection.execute(q)
            # add answer in eg_temp_test_to_solve_passage_conflict to store combined sol_passage and answer_string 
            q = '''
                ALTER TABLE eg_temp_test_to_solve_passage_conflict
                ADD answer TEXT;
                ''' 
            await connection.execute(q)
            

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())