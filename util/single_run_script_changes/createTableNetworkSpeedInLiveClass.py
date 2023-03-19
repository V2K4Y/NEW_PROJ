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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_scheduled_live_class_network_data (
                    ID SERIAL NOT NULL,
                    zoom_schedule_id INTEGER NOT NULL,
                    updated_connection_speed_in_megabits NUMERIC(5, 2),
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC'),
                    PRIMARY KEY(ID),
                    FOREIGN KEY(zoom_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID)
                );
                '''
            await connection.execute(q)
            print(">>> Table for network data is created successfully!")
            # Drop column updated_connection_speed_in_megabits from table eg_zoom_scheduled_live_classes since it is no longer needed.
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                DROP COLUMN updated_connection_speed_in_megabits;
                '''
            await connection.execute(q)
            print(">>> Column updated_connection_speed_in_megabits dropped successfully!")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())