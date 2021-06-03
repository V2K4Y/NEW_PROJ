from os import getenv
from os.path import dirname, join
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


eg_fcm_project_id_server_key_mapping = '''
CREATE TABLE eg_fcm_project_id_server_key_mapping (
    fcm_project_id TEXT UNIQUE NOT NULL,
    server_key TEXT NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (fcm_project_id)
);
'''

eg_user_fcm_token_mapping = '''
CREATE TABLE eg_%s_user_fcm_token_mapping (
    ID SERIAL NOT NULL,
    user_id INTEGER UNIQUE NOT NULL,
    fcm_token TEXT NOT NULL,
    fcm_project_id TEXT NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (fcm_project_id) REFERENCES eg_fcm_project_id_server_key_mapping(fcm_project_id)
);
'''

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            await connection.execute(eg_fcm_project_id_server_key_mapping)
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                print('>> Adding table for domain: %s' % wlc['domain'])
                await connection.execute(eg_user_fcm_token_mapping % (wlc['id'], wlc['id']))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())