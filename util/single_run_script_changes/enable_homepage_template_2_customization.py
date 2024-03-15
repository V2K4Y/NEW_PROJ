import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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
    client_id = 1
    template = '2'
    meta_value = [template, True]
    if client_id is None:
        print(">>> Please provide the client ID")
        return
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                VALUES ($1, $2, $3)
                ON CONFLICT(client_id, meta_key) DO UPDATE
                SET meta_value = $3;
                '''
            await connection.execute(q, client_id, 'ft_allow_homepage_customization', escape.json_encode(meta_value))

    print(">>> Homepage template 2 customization enabled successfully")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())