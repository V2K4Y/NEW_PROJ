import os, json, asyncpg, asyncio, aiohttp, random, re
from datetime import datetime, timedelta
from dotenv import load_dotenv
from bs4 import BeautifulSoup
from unidecode import unidecode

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

def extractTextFromHtml(raw_html):
    # Extract the text form html elements
    extracted_data = []
    for html_element in raw_html:
        if html_element.find('strong'):
            # Current affairs headings are inside strong tag so extract heading text only
            extracted_data.append([html_element.find('strong').text, []])
        elif extracted_data:
            # One heading may have more paragraph so extract all paragraphs for a heading
            extracted_data[-1][-1].append(html_element.text)
        
    return extracted_data


def restructureCAcontent(heading, content):
    '''
    Restructure current affairs data into a constant format.
    We are storing the data dividing into heading and content
    '''
    restructure_heading = '<strong>%s</strong>' % heading[3:].strip()   # take texts after 3 index to remove heading numbering
    restructure_content = ''
    for content_text in content:
        # Concatenate all paragraphs for a heading
        restructure_content += '<p>%s</p>' % content_text
    return restructure_heading + restructure_content


async def daytodayGkScrapper(pool):
    DAYTODAYGK_HISTORY = 'json/daytodaygk_history.json'
    DAYTODAYGK_BASE_URL = "https://www.daytodaygk.com/category/current-affairs/current-affairs-%s/"
    # DAYTODAYGK_CA_URL = 'https://www.daytodaygk.com'                  # For now this is unused beacause already links have the domain prefix also
    ORIGIN_SOURCE = 'daytodaygk'
    CA_RAW_DATA, CA_CONTENT, FIRST_CALL = None, None, True
    history_data = dict()

    if os.path.exists(DAYTODAYGK_HISTORY):
        with open(DAYTODAYGK_HISTORY, 'r', encoding = 'utf-8') as f:
            history_data = json.loads(f.read())
    else:
        if not os.path.exists('json'):
            os.mkdir('json')

    # Get today's date
    today = datetime.now().strftime("%d,%B,%Y").split(',')
    year = today[2]
    response_status = None
    last_article_date = history_data.get('last_article_date')

    print('>> Last Inserted Article Date: %s' % last_article_date)
    response_status = None
    url = DAYTODAYGK_BASE_URL %  year
    random_q = str(random.randint(0,1000000))
    CA_DATA_FOR_INSERT = []
    async with aiohttp.ClientSession() as session:
        res = await session.get(url+"?"+random_q)
        response_status = res.status
        RAW_DATA = await res.text()
    
    if response_status == 200:
        # Use BS to find content
        soup = BeautifulSoup(RAW_DATA, 'html.parser')
        # Find Heading in the content to extract current Affairs
        content = soup.find_all('header', {'class': 'entry-header'})
        if content is None:
            print('  | Did not get data.')
        print('>> Fetched data')
        for heading in content:
            CA_CONTENT = []
            h2 = heading.find('h2', {'class': 'entry-title'})
            CURRENT_CA_URL = h2.find('a').get('href')
            CA_DATE_GROUP = unidecode(str(h2.find('a').get('title'))).split("-")
            if "current affairs daily digest" not in CA_DATE_GROUP[0].lower():
                continue
            try:
                CURRENT_CA_DATE = heading.find('span',{'class':'updated'}).text
            except:
                current_raw_date = CA_DATE_GROUP[1]
                current_raw_date_splitted = current_raw_date.split()
                if current_raw_date.find('&') > -1:
                    CURRENT_CA_DATE = '%s %s, %s' % (current_raw_date_splitted[0], int(current_raw_date_splitted[3]), current_raw_date_splitted[4])
                else:
                    CURRENT_CA_DATE = '%s %s, %s' % (current_raw_date_splitted[0], int(current_raw_date_splitted[1]), current_raw_date_splitted[2])
            
            if FIRST_CALL:
                updated_last_article_date = CURRENT_CA_DATE
                FIRST_CALL = False
            if is_past(last_article_date, CURRENT_CA_DATE):
                # Only Daily Digest card needs to be parsed
                if('Daily Digest' in CA_DATE_GROUP[0]):
                    # Sometimes CA are grouped according to  dates
                    CA_TITLE = 'Current Affairs Daily Digest - %s ' % CA_DATE_GROUP[1]
                    async with aiohttp.ClientSession() as session:
                        res = await session.get(CURRENT_CA_URL)
                        res_status = res.status
                        CA_RAW_DATA = await res.text()
                    if res_status != 200:
                        print('  | Did not get data for %s' % CURRENT_CA_DATE)
                        continue
                    
                    # Use BS to find content
                    soup = BeautifulSoup(CA_RAW_DATA, 'html.parser')
                    # Find Heading in the content by using style attribute "color" to extract current Affairs
                    html_content = soup.find("div", {"class": "entry-content"})
                    if html_content is None:
                        print('  | Did not get data.')
                        continue
                    CA_CONTENT = []
                    
                    html_content = html_content.find_all("p")
                    extracted_content = extractTextFromHtml(html_content)
                    for content in extracted_content:
                        CA_CONTENT.append(restructureCAcontent(content[0], content[1]))
                    CA_CONTENT = json.dumps(CA_CONTENT)
                    target_date = CA_DATE_GROUP[1].strip()
                    # Extract single date from two dates
                    if "&" in target_date:
                        # We are using filter in order to remove the empty elements that might come when splitting string having 1+ space in the heading
                        # Sameple Date format: December 13 & 14 2020
                        date_splited = list(filter(None, target_date.split(" ")))
                        target_date = '%s %s %s' % (date_splited[0], date_splited[-2], date_splited[-1])
                    ca_data_for_insert = (CA_TITLE, CA_CONTENT, ORIGIN_SOURCE, 1, datetime.strptime(target_date, '%B %d %Y'))
                    CA_DATA_FOR_INSERT.append(ca_data_for_insert)
                    print("  | "+CA_TITLE +" : Aggregated")
                continue
            else:
                print('>> No More Current Affairs to parse.')
                break
        print(">> Insertion Started..")
        
        async with pool.acquire() as connection:
            async with connection.transaction():
                # To preserve the Order reverse the list
                for row in reversed(CA_DATA_FOR_INSERT):
                    q = "INSERT INTO eg_current_affairs (title_1, content_1, origin_source, origin_wl_id, target_date) VALUES ($1, $2, $3, $4, $5);"
                    await connection.execute(q, *row)
        print('>> All Aggregated Current Affairs are inserted Successfully!')
        history_data['last_article_date'] = updated_last_article_date
        with open(DAYTODAYGK_HISTORY, 'w') as f:
            f.write(json.dumps(history_data))
    else:
        print(">> Didn't get the required Data.")

def is_past(date1, date2):
    return datetime.strptime(date1, '%B %d, %Y') < datetime.strptime(date2, '%B %d, %Y')


async def main():
    print('--------------------start----------------------')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    await daytodayGkScrapper(pool)
    print('---------------------end-----------------------')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())