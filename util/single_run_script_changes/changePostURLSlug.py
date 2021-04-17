import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
import re, string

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
        q = "SELECT ID, post_url_slug FROM eg_l2_exam_article_data ORDER BY ID;"
        db_Result_eg_l2_exam_article_data = await connection.fetch(q)

    modified_article_slug_data = list()

    for post_url in db_Result_eg_l2_exam_article_data:
        #to check where post_url is available and left Null 
        if post_url['post_url_slug'] is None :
            continue 
        modified_post_url = re.sub(r"[^a-zA-Z0-9-_]", '', post_url['post_url_slug'])
        modified_article_slug_data.append([post_url['id'], modified_post_url])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_l2_exam_article_data
                SET post_url_slug = $2
                WHERE ID = $1;
                ''' 
            await connection.executemany(q, modified_article_slug_data)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())