import os, json, asyncpg, asyncio, aiohttp
from datetime import datetime, timedelta
from dotenv import load_dotenv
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


def restructureCAcontent(content):
    '''
    Restructure data into a constant format.
    We are storing the data dividing into points in json encoded array format
    '''
    content_point_list = content.replace('<p>', '').replace('</p>', '').replace('\n', ' ').replace('\u2022 ', '').split('<br/>')
    content_point_list = [x.strip() for x in content_point_list]
    return json.dumps(content_point_list)

async def gkduniyaScrapper(pool):
    # Get today's date
    yesterday_datetime = (datetime.now() - timedelta(days=1)).strftime("%-d,%B,%Y").split(',')
    day = yesterday_datetime[0]
    month = yesterday_datetime[1]
    year = yesterday_datetime[2]
    
    GKDUNIA_CA_URL = 'https://www.gkduniya.com/current-affairs-%s-%s'
    ORIGIN_SOURCE = 'gkduniya'
    CA_RAW_DATA, CA_CONTENT = None, None
    '''
    This loop will iterate every hour until the current day's current affair is not uploaded in gkdunia
    '''
    print('>> Fetching data')
    while True:
        response_status = None
        url = GKDUNIA_CA_URL % (month.lower(), year)
        async with aiohttp.ClientSession() as session:
            res = await session.get(url)
            response_status = res.status
            CA_RAW_DATA = await res.text()
                
        if response_status != 200:
            print('  | Did not get data. Wait for 60 min')
            await asyncio.sleep(3600)
            continue
        print('>> Fetched data')
        
        print('>> Restructure the data')
        # Use BS to find content
        soup = BeautifulSoup(CA_RAW_DATA, 'html.parser')
        content = soup.find(id="content")
        
        day = int(day)
        # The identifing text is like this: '25th March, Current Affairs':
        day_suffix = "th" if 4 <= day <= 20 or 24 <= day <= 30 else ["st", "nd", "rd"][day % 10 - 1]
        h5_title = content.find('h5', text="%s%s %s, Current Affairs:" % (day, day_suffix, month))
        
        # If the the current affair of the current day is not found then wait for 60 min
        if h5_title is None:
            print('  | Did not get data. Wait for 60 min')
            await asyncio.sleep(3600)
            continue
        
        CA_CONTENT = str(h5_title.next_sibling)
        CA_CONTENT = restructureCAcontent(CA_CONTENT)
        CA_TITLE = 'Current Affairs Daily Digest - %s %s %s' % (day, month, year)
        ca_data_for_insert = [CA_TITLE, CA_CONTENT, ORIGIN_SOURCE, 1]
        break

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_current_affairs (title, content, origin_source, origin_wl_id) VALUES ($1, $2, $3, $4);"
            await connection.execute(q, *ca_data_for_insert)
    print('>> Inserted current affairs into the database')

async def main():
    print('-----------start------------')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    await gkduniyaScrapper(pool)
    print('------------end-------------')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())