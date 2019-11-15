from os import getenv
from os.path import dirname, join, exists, basename
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        whitelabel_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    async with pool.acquire() as connection:
        async with connection.transaction():
            for client in whitelabel_clients:
                print('>> Alter table structure for:', client['domain'])
                q = "ALTER TABLE eg_%s_users ADD COLUMN phone_verified BOOLEAN DEFAULT FALSE NOT NULL;" % client['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_users ALTER COLUMN user_phone TYPE VARCHAR(13);" % client['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_users ALTER COLUMN user_phone DROP NOT NULL;" % client['id']
                await connection.execute(q)

    for client in whitelabel_clients:
        print('>> Updating user data for:', client['domain'])
        async with pool.acquire() as connection:
            q = "SELECT ID, user_phone FROM eg_%s_users;" % client['id']
            users = await connection.fetch(q)

        batch_size = 100
        for st_idx in range(0, len(users), batch_size):
            curr_batch_users = users[st_idx : st_idx + batch_size]
            async with pool.acquire() as connection:
                async with connection.transaction():
                    for user in curr_batch_users:
                        if user['user_phone'][:3] != '000':
                            q = "UPDATE eg_%s_users SET phone_verified=$1 WHERE ID=$2;" % client['id']
                            await connection.execute(q, True, user['id'])
            print('   | Updated for users %s/%s' % (st_idx, len(users)))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())