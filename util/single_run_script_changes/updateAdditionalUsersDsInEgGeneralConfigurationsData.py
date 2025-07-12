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

    async with pool.acquire() as connection:
        q = 'SELECT meta_value FROM eg_general_configurations_data where meta_key = $1;'
        additional_users = await connection.fetchval(q, 'additional_users')
        additional_users = escape.json_decode(additional_users)
        for additional_user in additional_users:
            if additional_user['user_email'] != 'androiddemosupport@testseries.com':
                continue
            additional_user['user_name'] = 'Shashwat Vikram'
            additional_user['user_email'] = 'shashwat@edugorilla.com'
            additional_user['user_pass'] = 'Shashwat@23333'
            additional_user['user_phone'] = '9088298044'
            additional_user['access_level'] = 4
            additional_user['allow_to_activate_all_tests'] = False
           
        async with connection.transaction():
            q = '''
                UPDATE eg_general_configurations_data
                SET meta_value = $1
                WHERE meta_key = $2;
                '''
            await connection.execute(q, escape.json_encode(additional_users), 'additional_users')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
