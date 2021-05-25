import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime
from dateutil import tz
from bs4 import BeautifulSoup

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

URL_SLUG_PREFIX = "https://testseries.edugorilla.com/exam-info/"

def getElementsHtml(data, exam_name):
    html_str = ''
    for element_data in data:
        html_str += '''
            <div>
                <div style="background-color: rgba(255,114,79,.1); padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
                    <a href='{0}' style="color: #e4431b; text-decoration: none;">
                        {1}
                    </a> 
                </div>
            </div>
        '''.format(URL_SLUG_PREFIX + (element_data[0] if element_data[0] else ''), element_data[1])

    html_str = '''  
        <div class="col-sm-12 col-lg-4 latest_updates_card">
            <div class="update_title_div">
                <h3 style='font-weight:1000; font-size: 18px'>{0} Latest Updates</h3>
                <hr>
            </div>
            <div class="col-sm-12 col-lg-12">
                {1}
            </div>
        </div>
        '''.format(exam_name, html_str)

    return html_str


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateL2ArticleOverview.py'"
        CRON_ID = await connection.fetchval(q)
        q = "SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id = $1;"
        last_updated_date = await connection.fetchval(q, CRON_ID)

        # It should be noted that "visibility" check shouldn't be done here because if an article is made to go from "Published" to "In Review" then will not get updated
        q = "SELECT DISTINCT l2_id FROM eg_l2_exam_article_data WHERE last_update >= $1;"
        l2_ids = [_['l2_id'] for _ in await connection.fetch(q, last_updated_date)]
        q = '''
            SELECT EEAD.ID, EEAD.post_body, EEAD.l2_id, L2.exam_name
            FROM eg_l2_exam_article_data AS EEAD
            INNER JOIN eg_exams AS L2 ON L2.ID = EEAD.l2_id
            WHERE l2_id = ANY($1::INT[]) AND EEAD.visibility = 9 AND EEAD.post_title ILIKE $2;
            '''
        db_result_article_data = await connection.fetch(q, l2_ids, '%' + 'overview' + '%')

        q = '''
            SELECT l2_id, (ARRAY_AGG((post_url_slug, post_sidebar_title) ORDER BY last_update DESC))[0:4] AS latest_url_slug
            FROM eg_l2_exam_article_data
            WHERE l2_id = ANY($1::INT[]) AND visibility = 9 AND post_title not ILIKE $2
            GROUP BY l2_id;
            '''
        db_result_latest_article_data = await connection.fetch(q, l2_ids, '%' + 'overview' + '%')

    latest_url_slug_with_l2_id = {_['l2_id'] : _['latest_url_slug'] for _ in db_result_latest_article_data}

    update_article_data = []
    if not db_result_article_data:
        print("No one article updated")
    for article_data in db_result_article_data:
        soup = BeautifulSoup(article_data['post_body'], 'html.parser')
        elements_html = getElementsHtml(latest_url_slug_with_l2_id[article_data['l2_id']], article_data['exam_name'])
        # Insert the latest update html in first card
        overview_title = '''
            <div class="overview_title_div">
                <h3 style='font-weight:1000; font-size: 18px'>{0} Overview</h3>
                <hr>
            </div>
            '''.format(article_data['exam_name'])
        soup.select_one('.overview_card .overview_title_div').replaceWith(BeautifulSoup(overview_title, 'html.parser'))
        soup.select_one('.overview_template .latest_updates_card').replaceWith(BeautifulSoup(elements_html, 'html.parser'))
        update_article_data.append([article_data['id'], str(soup.prettify())])


    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_l2_exam_article_data WHERE visibility = 3;"
            await connection.execute(q)
            q = "UPDATE eg_l2_exam_article_data SET post_body = $2 WHERE ID = $1;"
            await connection.executemany(q, update_article_data)
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())