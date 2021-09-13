import os, json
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        column_name = '%'+'user_id_updated'+'%'
        q = '''
            SELECT CONSTRAINT_NAME
            FROM information_schema.table_constraints
            WHERE constraint_type = $1 AND table_name = $2 AND CONSTRAINT_NAME ILIKE $3;
            '''
        foreign_key_constraint_name = await connection.fetchval(q, 'FOREIGN KEY', 'eg_tracking_edit_user_details', column_name)

        async with connection.transaction():
            q = "ALTER TABLE eg_tracking_edit_user_details DROP CONSTRAINT %s;" % foreign_key_constraint_name
            await connection.execute(q)

            q = '''
                ALTER TABLE eg_tracking_edit_user_details
                    ADD COLUMN origin_wl_id INTEGER NOT NULL DEFAULT 1 REFERENCES eg_whitelabel_clients(ID);
                '''
            await connection.execute(q)

            q = '''
                ALTER TABLE eg_tracking_edit_user_details
                    ALTER COLUMN origin_wl_id DROP DEFAULT;
                '''
            await connection.execute(q)
        print(">>> Table Altered")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())