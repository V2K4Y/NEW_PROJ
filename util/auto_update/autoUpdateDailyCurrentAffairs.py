from tornado import escape
import os, asyncpg, asyncio, aiohttp, re
from datetime import datetime
from dotenv import load_dotenv
from bs4 import BeautifulSoup
import html
from dateutil import tz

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


async def currentAffairScrapper(pool):
    AFFAIRSCLOUD_BASE_URL = "https://affairscloud.com/wp-json/wp/v2/posts?categories=2534&page=1&order=desc&per_page=5&context=view&status=publish"
    ORIGIN_SOURCE = 'affairscloud'
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with aiohttp.ClientSession() as session:
        async with session.get(AFFAIRSCLOUD_BASE_URL) as res:
            if res.status != 200:
                print("Error in URL")
                return False
            raw_ca_json_data = await res.json()

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateDailyCurrentAffairs.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            return 

        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'most_recent_current_affair_id';"
        most_recent_current_affair_id = await connection.fetchval(q)
    current_affair_data = []
    for current_affair in raw_ca_json_data[::-1]:
        if most_recent_current_affair_id is not None and current_affair['id'] <= int(most_recent_current_affair_id):
            print("Current affair already exist!!")
            continue

        raw_date_string = html.unescape(current_affair['title']['rendered'])
        raw_current_date = list(filter(None, raw_date_string.split(" ")))
        target_date = '%s %s %s' % (raw_current_date[-2], raw_current_date[-3], raw_current_date[-1])
        raw_current_affairs_data = current_affair['content']['rendered']

        soup = BeautifulSoup(raw_current_affairs_data, 'html.parser')

        # Wrapping <ul> tag into <p> tag to avoid the issue of not getting <ul> tag content.
        for ul_tag in soup.find_all("ul"):
            ul_tag.wrap(soup.new_tag("p"))

        content_html = soup('p')
        content_html = content_html[4:-8]        # Deleting extra data with html
        for html_data in content_html:
            for img_tag in html_data("img"):
                img_tag.decompose()
            for anchor_tag in html_data("a"):
                del anchor_tag['href']
                # Added check to avoid the removel of required content available in anchor tag
                if re.search(r"read\s*full\s*news", anchor_tag.get_text(strip=True).lower()):
                    anchor_tag.decompose()
            for p_tag in html_data.find_all("span" , {"style": "color: #ff0000;"}):
                p_tag.decompose()

        ca_content = []

        for raw_article in content_html:
            orig_article = str(raw_article).replace('<p style="text-align: center;"></p>', '').replace('\n', '').replace('style="font-weight: 400;"', "")
            if orig_article == '':
                continue
            ca_content.append(orig_article)

        str_ca_content = "".join(ca_content)
        current_affairs_aticles_list = str_ca_content.split('<p><span style="color: #0000ff;">')[1:]
        encoded_current_affairs_aticles = escape.json_encode(current_affairs_aticles_list)

        current_affairs_title = 'Current Affairs Daily Digest - %s' % " ".join(raw_current_date[2:])
        current_affair_data.append([current_affairs_title, encoded_current_affairs_aticles, ORIGIN_SOURCE, 1, datetime.strptime(target_date, '%B %d %Y')])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            if len(current_affair_data) > 0:
                q = "INSERT INTO eg_current_affairs (title_1, content_1, origin_source, origin_wl_id, target_date) VALUES ($1, $2, $3, $4, $5);"
                await connection.executemany(q, current_affair_data)

                q =  '''
                    INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES('most_recent_current_affair_id', $1)
                    ON CONFLICT(meta_key)
                    DO UPDATE SET meta_value = $1;
                    '''
                await connection.execute(q, str(raw_ca_json_data[0]['id']))
    print('>> All Aggregated Current Affairs are inserted Successfully!')


async def main():
    print('--------------------start----------------------')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    await currentAffairScrapper(pool)
    print('---------------------end-----------------------')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())