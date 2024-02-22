import os, json
from dateutil import parser
import asyncpg, asyncio, aiohttp
from dotenv import load_dotenv
from hashlib import sha256
from datetime import datetime
import pytz

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def getInshortsData(pool, image_path):
    SOURCE_NAME = 'inshorts'
    INSORT_HISTORY_PATH = 'json/insort_history.json'
    INSHORTS_CATEGORIES = list()
    L0_IDS = list()

    # Get all L0 ids and categories
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_exams WHERE level=0;'
        res_l0s = await connection.fetch(q)
        q = 'SELECT ID, category FROM eg_current_news_categories ORDER BY ID;'
        res_categories = await connection.fetch(q)
    
    L0_IDS = [_['id'] for _ in res_l0s]
    INSHORTS_CATEGORIES = [{
            'id': _['id'],
            'name': _['category'].lower()
        } for _ in res_categories
    ]
    news_data, image_data, history_data, current_data = list(), list(), dict(), dict()

    # Get last article details
    if os.path.exists(INSORT_HISTORY_PATH):
        with open(INSORT_HISTORY_PATH, 'r', encoding='utf-8') as f:
            history_data = json.loads(f.read())
    else:
        if not os.path.exists('json'):
            os.mkdir('json')
    async with aiohttp.ClientSession() as session:
        news_hash_id_list = []                      # One news belong to many categories that's why to remove duplicate news we need to skip those news data which have already store in prepared data
        print("Completed Categories from inshorts:")
        for current_category in INSHORTS_CATEGORIES:
            article_count, page_number, last_article_time, current_attempt, max_attempts = 0, 1, history_data.get(current_category['name']), 0, 3
            while page_number != 0:
                url = 'https://inshorts.com/api/en/search/trending_topics/%s?page=%s&type=NEWS_CATEGORY' % (current_category['name'], page_number)
                res = await session.get(url)
                if res.status == 200:
                    result = json.loads(await res.text())
                    if not result['error'] and len(result['data']['news_list']):
                        for current_article in result['data']['news_list']:
                            if 'news_obj' in current_article:
                                news_hash_id = current_article['news_obj']['hash_id']
                                if news_hash_id in news_hash_id_list:
                                    page_number += 1
                                    continue
                                # get article date and time
                                current_article_datetime = current_article['news_obj']['created_at']
                                # break if the article already fetched
                                if last_article_time and last_article_time >= current_article_datetime:
                                    page_number = -1
                                    break
                                if current_category['name'] not in current_data:
                                    current_data[current_category['name']] = current_article_datetime
                                # Extract image url
                                original_image_url = current_article['news_obj']['image_url'].replace('images.newsinshorts.com.edgesuite.net', 'assets.inshorts.com')
                                image_ext = 'jpg'
                                image_name = '%s.%s' % (sha256(original_image_url.encode()).hexdigest()[:10], image_ext)
                                image_file_absolute_url = '%s/%s' % (image_path.replace('../../', '/'), image_name)
                                image_data.append([original_image_url, image_name, current_category['name']])

                                # Extract title, content, date, source
                                current_article_title = current_article['news_obj']['title']
                                if not any(data['title'] == current_article_title for data in news_data):
                                    current_article_info = {
                                        'title': current_article_title,
                                        'content': current_article['news_obj']['content'],
                                        'image': image_file_absolute_url,
                                        'date_created': datetime.fromtimestamp(current_article_datetime/1000, pytz.UTC),
                                        'category_id': current_category['id'],
                                        'source_name': SOURCE_NAME,
                                        'full_article_info': json.dumps({
                                            'name': current_article['news_obj']['source_name'],
                                            'link': current_article['news_obj']['source_url']
                                        })
                                    }
                                    news_data.append(current_article_info)
                                    article_count += 1
                                    news_hash_id_list.append(news_hash_id)
                            page_number += 1
                    else:
                        page_number = 0
                        break
                elif current_attempt < max_attempts:
                    current_attempt += 1
                    print('     Attempt Made:', current_attempt, '/', max_attempts)
                    await asyncio.sleep(2)
                else:
                    page_number = 0
                    break
            print('     %s (new article count: %s)' % (current_category['name'], article_count))

        # Download images
        if len(image_data) > 0:
            skipped_image_count = 0
            for idx, image in enumerate(image_data):
                raw_image = await session.get(image[0])

                if raw_image:
                    try:
                        with open('%s/%s' % (image_path,image[1]), 'wb') as f:
                            f.write(await raw_image.read())
                        print("Image downloaded: %s/%s" % (idx, len(image_data)), end='\r')
                    except:
                        skipped_image_count += 1
            print("\nImage download complete")
            print('Skipped images: %s' % str(skipped_image_count))

        # Insert data into database
        if len(news_data) > 0:
            print('Inserting data in DB:')
            current_batch, batch_size = 0, 50
            for nd_idx in range(0, len(news_data), batch_size):
                curr_batch_news_data = news_data[nd_idx : nd_idx + batch_size]
                print('Batch in Progress: %s / %s' % (current_batch + 1, len(news_data) // batch_size + 1), end='\r')
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        for curr_news in curr_batch_news_data:
                            q = "INSERT INTO eg_current_news (title, content, image, date_created, origin_wl_id) VALUES ($1, $2, $3, $4, $5) RETURNING ID;"
                            cn_id = await connection.fetchval(q, curr_news['title'], curr_news['content'], curr_news['image'], curr_news['date_created'], 1)
                            q = "INSERT INTO eg_current_news_meta (ID, category_id, full_article_source, origin_source, origin_wl_id) VALUES ($1, $2, $3, $4, $5);"
                            await connection.execute(q, cn_id, curr_news['category_id'], curr_news['full_article_info'], SOURCE_NAME, 1)
                            lo_ids_with_current_news_id = [ [cn_id, x] for x in L0_IDS]
                            q = "INSERT INTO eg_current_news_l0_id_map(current_news_id, l0_id) VALUES ($1, $2);"
                            await connection.executemany(q, lo_ids_with_current_news_id)
                current_batch += 1
            print("Articles insertion into databse complete")
        else:
            print("No new article")

        # Save history data
        with open(INSORT_HISTORY_PATH, 'w') as f:
            history_data.update(current_data)
            f.write(json.dumps(history_data)) # saving history data for future reference




async def main():
    print('-----------start------------')
    image_path = '../../static/images/current_news'
    # making image directory if not exists for current affairs
    if not os.path.exists(image_path):
        os.mkdir(image_path)
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    await getInshortsData(pool, image_path)
    print('------------end-------------')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())