import os, asyncpg, asyncio,json
from dotenv import load_dotenv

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
    meta_value = json.dumps({
                    "app_store_connect_api_key_data": """LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tDQpNSUdUQWdFQU1CTUdCeXFHU000OUFnRUdDQ3FHU000OUF3RUhCSGt3ZHdJQkFRUWdBS1IveTFySFFWck5wcWtrDQpWZFdLUUVKOU0xYmV1d0ZDS3JxSWljMzJsSGlnQ2dZSUtvWkl6ajBEQVFlaFJBTkNBQVFOQXdGYWxBLzVhQUlIDQpwTStiYk5QeGN3VGVVSURmRTBHK0pRUGVIZ2xmYlBUZlZJeFBqdFdEdjZyajFJcnRhQ1pyZEwwVks2OE91WWZhDQovaGcwYUg1WA0KLS0tLS1FTkQgUFJJVkFURSBLRVktLS0tLQ==""",
                    "app_store_connect_api_key_id": "3L5QR48589",
                    "issuer_id": "7b88dc06-4e91-4826-b9c5-9dc63138483a"
                })
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = """
                INSERT INTO eg_general_configurations_data (meta_key, meta_value)
                VALUES ($1, $2)
                ON CONFLICT (meta_key)
                DO UPDATE SET meta_value = EXCLUDED.meta_value;
            """
            await connection.execute(q, 'inapp_secret_key', meta_value)
    print("Added KEYS")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())