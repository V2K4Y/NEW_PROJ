import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime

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
    privilege_client_id = 1
    async with pool.acquire() as connection:
        q = 'SELECT ID, date_created FROM eg_current_news where origin_wl_id != $1;'
        db_result_daily_news = await connection.fetch(q, privilege_client_id)

        final_daily_news_data = []
        for row in db_result_daily_news:
            current_time = row['date_created'].strftime("%Y/%m/%d %H:%M:%S%z")
            final_daily_news_data.append([datetime.strptime(current_time, "%Y/%m/%d %H:%M:%S%z"), row['id']])
        
        async with connection.transaction():
            q = '''
                UPDATE eg_current_news
                SET date_created = $1
                WHERE ID = $2;
                '''
            await connection.executemany(q, final_daily_news_data)
    
    print("Daily news dates are updated")
            

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())