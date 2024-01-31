import os
import asyncpg, asyncio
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
    target_user_email = 'androiddemosupport@testseries.com'
    new_user_name = 'Android Supports'
    new_user_email = 'androidsupports@learningsolutions.com'

    origin_wl_id_list = []

    if not origin_wl_id_list:
        print('origin_wl_id_list is empty')
        return

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            for client_id in origin_wl_id_list:
                print('Updaing details for client id', client_id)
                # update password for every client
                q = "UPDATE eg_%s_users SET user_name = $1, user_email = $2  WHERE user_email = $3 RETURNING ID;" % client_id
                user_id = await connection.fetchval(q, new_user_name, new_user_email, target_user_email)

                if user_id is None:
                    print('Email id not exists')
                    continue
                # Delete any pre-existing token for that user for every client
                q = "DELETE FROM eg_%s_login_session WHERE user_id = $1;" % client_id
                await connection.execute(q, user_id)
    print('Done')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
