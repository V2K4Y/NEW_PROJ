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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Create table for l3_tags
            q = '''
                CREATE TABLE eg_l3_tags (
                    ID SERIAL NOT NULL,
                    tag_name VARCHAR(255) NOT NULL,
                    PRIMARY KEY(ID),
                    UNIQUE (tag_name)
                );
                '''
            await connection.execute(q)
            q = '''
                CREATE TABLE eg_l3_tag_name_mapping (
                    ID SERIAL NOT NULL,
                    l3_id INTEGER NOT NULL,
                    tag_id INTEGER NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(l3_id) REFERENCES eg_sections(ID),
                    FOREIGN KEY(tag_id) REFERENCES eg_l3_tags(ID),
                    UNIQUE (l3_id)
                );
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
