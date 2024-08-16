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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    user_emails = ['prajakta@classmee.com', 'sanket@classmee.com', 'kailas@classmee.com']
    client_id = 3644

    async with pool.acquire() as connection:
        q = '''
            SELECT ID
            FROM eg_%s_users
            WHERE user_email = ANY($1::TEXT[]);
            ''' % client_id
        db_result_user_ids = await connection.fetch(q, user_emails)
        data_to_be_inserted = [[_['id'], 'college_admin', '1'] for _ in db_result_user_ids]
        async with connection.transaction():
            q = "INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value) VALUES ($1, $2, $3);" % client_id
            await connection.executemany(q, data_to_be_inserted)
    print(">> Data inserted successfully!!!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())