import os
from dotenv import load_dotenv
from tornado.web import escape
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)

    async with pool.acquire() as connection:
        q = "SELECT client_id, meta_key, meta_value FROM eg_whitelabel_client_features WHERE meta_key='ft_login_signup_tag_line';"
        db_result_meta_data = await connection.fetch(q)
        updated_meta_data = []
        for meta_data in db_result_meta_data:
            print('>> Updating meta key for client id:', meta_data['client_id'])
            meta_value = escape.json_encode({'tag_line': meta_data['meta_value']})
            updated_meta_data.append(['ft_login_signup_tag_line_heading', meta_value, 'ft_login_signup_tag_line', meta_data['client_id']])                 
            async with connection.transaction():
                q = 'UPDATE eg_whitelabel_client_features SET meta_key = $1, meta_value = $2 WHERE meta_key = $3 AND client_id = $4;'
                await connection.executemany(q, updated_meta_data)
        print('>> All meta keys were updated')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())