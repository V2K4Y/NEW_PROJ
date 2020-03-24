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
    CURRENT_NEWS_CATEGORIES = [
        ['National'],
        ['Business'],
        ['Sports'],
        ['World'],
        ['Politics'],
        ['Technology'],
        ['Startup'],
        ['Entertainment'],
        ['Miscellaneous'],
        ['Hatke'],
        ['Science'],
        ['Automobile']
    ]
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_current_news (
                    ID SERIAL NOT NULL,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    image TEXT,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY(ID)
                );
                '''
            await connection.execute(q)
            q = '''
                CREATE TABLE eg_current_news_categories (
                    ID SERIAL NOT NULL,
                    category VARCHAR(32) NOT NULL,
                    PRIMARY KEY(ID)
                );
                '''
            await connection.execute(q)
            q = '''
                CREATE TABLE eg_current_news_meta (
                    ID INTEGER NOT NULL,
                    category_id INTEGER NOT NULL,
                    full_article_source JSON,
                    origin_source VARCHAR(10),
                    origin_wl_id INTEGER NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(ID) REFERENCES eg_current_news(ID),
                    FOREIGN KEY(category_id) REFERENCES eg_current_news_categories(ID),
                    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)
            q = '''
                CREATE TABLE eg_current_news_l0_id_map (
                    ID SERIAL NOT NULL,
                    current_news_id INTEGER NOT NULL,
                    l0_id INTEGER NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(current_news_id) REFERENCES eg_current_news(ID),
                    FOREIGN KEY(l0_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)
            q = "INSERT INTO eg_current_news_categories (category) VALUES ($1);"
            await connection.executemany(q, CURRENT_NEWS_CATEGORIES)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())