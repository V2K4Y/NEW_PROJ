import os, asyncpg, asyncio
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    template = int(input("Please provide the template: "))
    if template not in [2, 3, 4, 5, 6]:
        print(">>> Please provide a valid template number i.e. 2, 3, 4, 5 or 6")
        return
    meta_key = 'default_homepage_template_%s_json' % template
    with open('default_homepage_template_%s_json.json' % template, 'r', encoding='utf-8') as f:
        meta_value = f.read()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                VALUES ($1, $2)
                ON CONFLICT(meta_key) DO UPDATE SET meta_value = $2;
                '''
            await connection.execute(q, meta_key, meta_value)

    print("Key inserted successfully")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())