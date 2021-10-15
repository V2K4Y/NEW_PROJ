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
            q = '''
                CREATE TABLE eg_topic_wise_test_configuration_blue_print (
                    ID SERIAL NOT NULL,
                    user_id INTEGER NOT NULL,
                    l3_id INTEGER NOT NULL,
                    blueprint_name VARCHAR(255) NOT NULL,
                    section_configuration TEXT NOT NULL,
                    sec_timing_enabled BOOLEAN,
                    duration INTEGER NOT NULL,
                    lang_supported VARCHAR(255) NOT NULL,
                    auto_created BOOLEAN,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (l3_id) REFERENCES eg_sections(ID)
                );
                '''
            await connection.execute(q)
    exit('Table Created')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())