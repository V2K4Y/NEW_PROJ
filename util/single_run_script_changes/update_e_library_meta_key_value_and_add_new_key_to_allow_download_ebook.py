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
        q = '''
            SELECT client_id, meta_key, meta_value
            FROM eg_whitelabel_client_features
            WHERE meta_key = $1 AND meta_value = $2;
            '''
        db_result_e_library_enabled_with_allow_download = await connection.fetch(q, 'ft_allow_e_library', '2')
        e_library_enabled_with_allow_download, allow_download_ebooks_client_ids = [], set()
        for feature_data in db_result_e_library_enabled_with_allow_download:
            allow_download_ebooks_client_ids.add(feature_data['client_id'])
            e_library_enabled_with_allow_download.append([feature_data['client_id'], 'ft_allow_download_ebooks', '1'])
        print("-> The clients having allow download E-books feature enabled are %s." % allow_download_ebooks_client_ids)            

        # Insert key new key for allow download ebooks and update E-Library feature key value to empty string
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                VALUES ($1, $2, $3);
                '''
            await connection.executemany(q, e_library_enabled_with_allow_download)

            q = '''
                UPDATE eg_whitelabel_client_features
                SET meta_value = $1
                WHERE meta_key = $2;
                '''
            await connection.execute(q, "", 'ft_allow_e_library')         # Save empty string as meta value.
            
    print(">>> Clients with permission to download eBooks now have the 'ft_allow_download_ebooks' key inserted, and the 'ft_allow_e_library' key value has been successfully updated to an empty string.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())