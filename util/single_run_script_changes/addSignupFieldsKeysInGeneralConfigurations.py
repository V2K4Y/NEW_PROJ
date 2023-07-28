import os, dotenv
import asyncpg, asyncio
import json
dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    signup_form_fields = [
        ["full_name","Full Name","text",True],
        ["email","Email address","text",True],
        ["phone","Phone Number","text",True],
        ["password","Password","text",True],
    ]
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES ($1, $2)"
            await connection.execute(q, 'default_signup_form_fields', json.dumps(signup_form_fields))
    print(">> Signup Field keys inserted.")    


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())