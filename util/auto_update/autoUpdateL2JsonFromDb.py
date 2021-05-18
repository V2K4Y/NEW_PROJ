import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime
from dateutil import tz
import sys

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

ORIGIN_WL_ID = 1

def updateJSONfile(l2_id, show_article_individually, articles_data):
    page_data = list()
    for article in articles_data:
        article_dict = {
            'card_title': article['post_title'],
            'sidebar_title': article['post_sidebar_title'],
            'card_desc': article['post_body'],
            'meta_tags_data': article['meta_tags_data'],
            'url_slug': article['post_url_slug']
        }
        page_data.append(article_dict)

    # Get JSON file path
    file_abspath = "../../%s/%s/%s.json" % (os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH"), ORIGIN_WL_ID, l2_id)
    parent_file_abspath =  os.path.dirname(file_abspath)
    if not os.path.exists(parent_file_abspath):
        os.makedirs(parent_file_abspath)

    with open(file_abspath, 'w', encoding='utf-8') as f:
        # Create json data
        json_data = {'page_data': page_data, 'show_individually': show_article_individually}
        # Write JSON data to file
        f.write(escape.json_encode(json_data))


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = 4
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with pool.acquire() as connection:
        q = "SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id = $1;"
        last_updated_date = await connection.fetchval(q, CRON_ID)

        # We only get L2 IDs whose last_update column is after last_updated_date of the cron service
        # It should be noted that "visibility" check shouldn't be done here because if an article is made to go from "Published" to "In Review" then the JSON will not get updated
        q = '''
            SELECT DISTINCT EEAD.l2_id, L2.show_article_individually
            FROM eg_l2_exam_article_data AS EEAD
            INNER JOIN eg_exams AS L2 ON L2.id = EEAD.l2_id
            WHERE EEAD.last_update >= $1;
            '''
        L2_ids = [[_['l2_id'], _['show_article_individually']] for _ in await connection.fetch(q, last_updated_date)]

    if L2_ids:
        for l2 in L2_ids:
            # Get all articles of current L2 and restructure them to update in Json file
            async with pool.acquire() as connection:
                q = '''
                    SELECT post_title, post_sidebar_title, post_body, meta_tags_data, post_url_slug
                    FROM eg_l2_exam_article_data
                    WHERE l2_id = $1 AND visibility = 9
                    ORDER BY popularity;
                    '''
                articles_data_db = await connection.fetch(q, l2[0])

            updateJSONfile(l2[0], l2[1], articles_data_db)
            print(">> Updated JSON for L2 ID: %s" % l2)

    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_l2_exam_article_data WHERE visibility = 3;"
            await connection.execute(q)
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())