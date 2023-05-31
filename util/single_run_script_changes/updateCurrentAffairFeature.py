import os
from dotenv import load_dotenv
import asyncpg, asyncio

load_dotenv(os.path.join(os.path.dirname(__file__), '../../.env'))
dsn = "postgres://%s:%s@%s:%s/%s" % (os.getenv('DB_USER'), os.getenv('DB_PASS'), os.getenv('DB_HOST'), os.getenv('DB_PORT'), os.getenv('DB_NAME'))


async def main():
    pool = await asyncpg.create_pool(dsn, min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_whitelabel_clients 
            WHERE ID NOT IN (
                SELECT origin_wl_id
                FROM eg_tracking_whitelabel_allowed_features_toggle
                WHERE feature_key = $1 AND date_created >= '2023-04-21 23:59:59' AND activity_type = 0
            ) AND date_created <= '2023-04-21 23:59:59';
            '''
        db_result_wl_client_id = await connection.fetch(q, 'ft_show_news_and_current_affairs')
        feature_data = []
        for row in db_result_wl_client_id:
            feature_data.append([row['id'], 'ft_show_news_and_current_affairs', '1'])

        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value) 
                VALUES($1, $2, $3) 
                ON CONFLICT(client_id, meta_key) 
                DO NOTHING;
                '''
            await connection.executemany(q, feature_data)
        print(">>>>>> Current affair feature updated successfully")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())