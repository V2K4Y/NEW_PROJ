import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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
    origin_wl_id = 1
    visibility = 9

    # Get JSON folder name
    folder_name = "../../%s/%s" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), origin_wl_id)

    if os.path.exists(folder_name):
        print(">> Updating data")
        # Get all json files list in folder
        all_files = os.listdir(folder_name)

        batch_size = 100
        # Restructure data for database table in batches
        for rt_idx in range(0, len(all_files), batch_size):
            update_data = list()
            print("Progress : %s %%" % round(rt_idx*100/len(all_files), 2), end='\r')

            curr_batch_files = all_files[rt_idx : rt_idx + batch_size]
            for l2_json in curr_batch_files:
                file_path = "%s/%s" % (folder_name, l2_json)
                with open(file_path, 'r', encoding='utf-8') as f:
                    l2_data = f.read()
                l2_data = escape.json_decode(l2_data)
                l2_id = int(l2_json.split('.')[0])

                if 'page_data' in l2_data:
                    # Continue only if articles are available in json file
                    # Get popularity from eg_exams table to include in table row
                    async with pool.acquire() as connection:
                        q = "SELECT popularity FROM eg_exams WHERE ID = $1;"
                        db_popularity = await connection.fetchval(q, l2_id)
                    popularity = db_popularity if db_popularity else 0
                    meta_tags_data = ""
                    if 'meta_data' in l2_data:
                        meta_tags_data = l2_data['meta_data']
                    # Loop through each article availabe in json file in file and create a row for database table
                    for article in l2_data['page_data']:
                        update_data.append([l2_id, article['card_title'], article['sidebar_title'], article['card_desc'], meta_tags_data, visibility, popularity])

            async with pool.acquire() as connection:
                async with connection.transaction():
                    # Insert the structured data into database table
                    q = '''
                        INSERT INTO eg_l2_exam_article_data (l2_id, post_title, post_sidebar_title, post_body, meta_tags_data, visibility, popularity)
                        VALUES ($1, $2, $3, $4, $5, $6, $7);
                        '''
                    await connection.executemany(q, update_data)
        print(">> Updated data for all L2 files")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
