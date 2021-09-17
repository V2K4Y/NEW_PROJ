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

eg_zoom_accounts_pool = '''
CREATE TABLE eg_zoom_accounts_pool (
    ID SERIAL NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_email VARCHAR(255) UNIQUE NOT NULL,
    account_password VARCHAR(255) NOT NULL,
    date_of_birth TIMESTAMP WITH TIME ZONE NOT NULL,
    zoom_jwt_api_key TEXT NOT NULL,
    zoom_jwt_api_secret TEXT NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    is_meeting_active BOOLEAN,
    zoom_meeting_id_before_autorenew TEXT,
    zoom_meeting_id_autorenewed_date TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (ID)
);
'''

eg_zoom_scheduled_live_classes = '''
CREATE TABLE eg_zoom_scheduled_live_classes (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    scheduler_user_id INTEGER NOT NULL,
    user_group_id INTEGER,
    host_join_time TIMESTAMP WITH TIME ZONE,
    last_ping_from_host TIMESTAMP WITH TIME ZONE,
    zoom_account_id INTEGER,
    zoom_meeting_id TEXT NOT NULL,
    zoom_meeting_password TEXT NOT NULL,
    zoom_meeting_host_email VARCHAR(255) NOT NULL,
    lecture_name TEXT NOT NULL,
    meeting_scheduled_date TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY(ID),
    FOREIGN KEY(zoom_account_id) REFERENCES eg_zoom_accounts_pool(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

eg_general_configurations_data = '''
CREATE TABLE eg_general_configurations_data (
    ID SERIAL NOT NULL,
    meta_key VARCHAR(255) UNIQUE NOT NULL,
    meta_value TEXT NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID)
);
'''

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            await connection.execute(eg_fcm_project_id_server_key_mapping)
            await connection.execute(eg_general_configurations_data)
            await connection.execute(eg_zoom_accounts_pool)
            await connection.execute(eg_zoom_scheduled_live_classes)
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                print('>> Adding table for domain: %s' % wlc['domain'])
                await connection.execute(eg_user_fcm_token_mapping % (wlc['id'], wlc['id']))
            q = "INSERT INTO eg_cron_services(script_name) VALUES('autoFreeZoomAccountsPool.py');"
            await connection.execute(q)
            q = "INSERT INTO eg_cron_services(script_name) VALUES('autoRenewLiveZoomMeetingIDNearExpiry.py');"
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())