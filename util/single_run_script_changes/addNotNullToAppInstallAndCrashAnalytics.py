import os
from dotenv import load_dotenv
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add "NOT NULL" constraint to "daily_user_installs", "active_device_installations", "install_events", "update_events", "uninstall_events" of "eg_analytics_android_app_installs"
            q = '''
                ALTER TABLE eg_analytics_android_app_installs
                    ALTER COLUMN daily_user_installs SET NOT NULL,
                    ALTER COLUMN active_device_installations SET NOT NULL,
                    ALTER COLUMN install_events SET NOT NULL,
                    ALTER COLUMN update_events SET NOT NULL,
                    ALTER COLUMN uninstall_events SET NOT NULL;
                '''
            await connection.execute(q)

            # Add "NOT NULL" constraint to "daily_crash_count", "daily_anr_count" of "eg_analytics_android_app_crashes"
            q = '''
                ALTER TABLE eg_analytics_android_app_crashes
                    ALTER COLUMN daily_crash_count SET NOT NULL,
                    ALTER COLUMN daily_anr_count SET NOT NULL;
                '''
            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())