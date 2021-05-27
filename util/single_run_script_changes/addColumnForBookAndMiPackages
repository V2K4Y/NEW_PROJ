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

    async with pool.acquire() as connection:
        # fetch all clients id
        q = "SELECT id FROM eg_whitelabel_clients;"
        db_result_origin_wl_id = await connection.fetch(q)

        # add book_package_id and mi_package_id in eg_offers for every existing clients 
        async with connection.transaction():
            for clients in db_result_origin_wl_id :
                q = '''
                    ALTER TABLE eg_%s_offers
                    ADD book_package_id INTEGER,
                    ADD mi_package_id INTEGER,
                    ADD FOREIGN KEY(book_package_id) REFERENCES eg_book_details(ID),
                    ADD FOREIGN KEY(mi_package_id) REFERENCES eg_personal_interview_packages(ID);
                    ''' % clients['id']
                await connection.execute(q)
                    

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())