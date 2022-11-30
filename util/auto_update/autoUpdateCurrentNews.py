import os, re, json, html5lib
import asyncpg, asyncio, aiohttp
from datetime import datetime
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from hashlib import sha256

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


async def getInshortsData(pool, max_page_count_old_data, image_path):
    SOURCE_NAME = 'inshorts'
    INSORT_HOME_URL = 'https://inshorts.com/en/read'
    INSORT_AJAX_URL = 'https://inshorts.com/en/ajax/more_news'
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
    news_data, image_data, history_data = list(), list(), dict()

    # Get last article details
    if os.path.exists(INSORT_HISTORY_PATH):
        with open(INSORT_HISTORY_PATH, 'r', encoding='utf-8') as f:
            history_data = json.loads(f.read())
    else:
        if not os.path.exists('json'):
            os.mkdir('json')

    async with aiohttp.ClientSession() as session:
        print("Completed Categories from inshorts:")
        for single_category in INSHORTS_CATEGORIES:
            # news_offset is required to fetch more data from a category.
            rotation_count, news_offset, article_count = 1, None, 0

            while rotation_count > 0:
                result = None

                if rotation_count == 1:
                    '''
                    Get the first page data of a category
                    '''
                    # Get last article data from a category
                    last_article_time = history_data.get(single_category['name'])
                    url = '%s/%s' % (INSORT_HOME_URL, single_category['name'])
                    await asyncio.sleep(2)
                    res = await session.get(url)
                    if res.status == 200:
                        result = await res.text()
                        soup = BeautifulSoup(result, 'html.parser')
                        script = soup.find_all('script')[-1].string
                        news_offset = re.search('var min_news_id = "(.*)";', script).group(1)
                        raw_content = soup.find('div', class_='card-stack')
                        all_raw_articles = raw_content.find_all('div', class_='news-card')
                        history_data[single_category['name']] = all_raw_articles[0].find('span', attrs={'itemprop': 'datePublished'})['content']
                else:
                    '''
                    Load more page data of a category if required.
                    '''
                    url = INSORT_AJAX_URL
                    payload = {'category':single_category['name'], 'news_offset': news_offset}
                    res = await session.post(url, data=payload, headers={'Content-Type': 'application/x-www-form-urlencoded'})
                    if res.status == 200:
                        result = json.loads(await res.text())
                        soup = BeautifulSoup(result['html'], 'html.parser')
                        news_offset = result['min_news_id']
                        all_raw_articles = soup.find_all('div', class_='news-card')

                if result:
                    for single_article in all_raw_articles:

                        # get article date and time
                        raw_datetime = single_article.find('span', attrs={'itemprop': 'datePublished'})
                        article_datetime = datetime.strptime(raw_datetime['content'], '%Y-%m-%dT%H:%M:%S.%fZ')

                        # break if the article already fetched
                        if last_article_time == raw_datetime['content']:
                            rotation_count = -1
                            break
                        else:
                            # Extract image url
                            raw_image = single_article.find(class_='news-card-image')
                            regex = "http.*.jpg"
                            original_image_url = re.search(regex, raw_image['style']).group(0)
                            image_ext = '.jpg'
                            image_name = '%s.%s' % (sha256(original_image_url.encode()).hexdigest()[:10], image_ext)
                            image_file_absolute_url = "%s/%s" % (image_path.replace('../../', '/'), image_name)
                            image_data.append([original_image_url, image_name, single_category['name']])

                            # Extract title, content, date, source
                            title = single_article.find('span', attrs={'itemprop': 'headline'}).string
                            content = single_article.find('div', attrs={'itemprop': 'articleBody'}).string
                            full_article_source = single_article.find('a', class_='source')
                            full_article_info = dict()
                            if full_article_source:
                                full_article_info = {'name': full_article_source.string, 'link': full_article_source['href']}
                            if not any(data['title'] == title for data in news_data):                                
                                single_article_info = {
                                    'title': title,
                                    'content': content,
                                    'image': image_file_absolute_url,
                                    'date_created': article_datetime,
                                    'category_id': single_category['id'],
                                    'source_name': SOURCE_NAME,
                                    'full_article_info': json.dumps(full_article_info)
                                }
                                
                                news_data.append(single_article_info)
                                article_count += 1

                rotation_count += 1

                if rotation_count > max_page_count_old_data:
                    rotation_count = -1

            print('     %s (new article count: %s)' % (single_category['name'], article_count))
        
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
            batch_size = 100
            for nd_idx in range(0, len(news_data), batch_size):
                curr_batch_news_data = news_data[nd_idx : nd_idx + batch_size]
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
            print("Articles insertion into databse complete")
        else:
            print("No new article")

        # Save history data
        with open(INSORT_HISTORY_PATH, 'w') as f:
            f.write(json.dumps(history_data))




async def main():
    print('-----------start------------')
    max_page_count_old_data = 1
    image_path = '../../static/images/current_news'
    # making image directory if not exists for current affairs
    if not os.path.exists(image_path):
        os.mkdir(image_path)
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    await getInshortsData(pool, max_page_count_old_data, image_path)
    print('------------end-------------')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())