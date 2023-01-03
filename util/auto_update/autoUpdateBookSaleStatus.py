import os, csv
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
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

REPRO_CATALOGUE_URL = "https://pub.reproindialtd.com/catalogMetadataPILList"

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'repro_api_token' AND origin_wl_id = 1;"
        REPRO_API_TOKEN = await connection.fetchval(q)

    # Repro URL to fetch listed products list.
    req_headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer %s' % REPRO_API_TOKEN
    }
    # Prepare request body data to be sent in the request.
    req_data = {
        "searchText": "",
        "publisherList": ["EduGorilla Community Pvt.Ltd"],
        "partnerList": [],
        "channelList": [],
        "lobList": ["2"],       # Here we add "2" in the list because we want to fetch only SRDP books. SRDP books are only for our portal.
        "contentAvailList": [],
        "listedUnListedlist": [],
        "sellableNonSellablelist": [],
        "genreList": [],
        "reviewNeededlist": [],
        "partnerCACodeList": [],
        "reviewFieldList": [],
        "b2bNonb2blist": [],
        "primarySecondarylist": [],
        "size": 10
    }

    offset = 0
    scroll_id = None
    db_update_data = list()

    while True:
        req_data['scrollId'] = scroll_id
        req_data['offset'] = offset

        async with aiohttp.ClientSession() as session:
            res = await session.post(REPRO_CATALOGUE_URL, headers=req_headers, data=escape.json_encode(req_data))
            res_data = await res.json()

        if not res_data['status']:
            break

        catalog_metadata_list = res_data['data']['catalogMetadataDTOList']
        scroll_id = res_data['data']['scrollId']

        print(">> Total %s books data recieved in offset %s" % (len(catalog_metadata_list), offset))
        if not len(catalog_metadata_list):
            break

        # Restructure data to update in database table.
        for book in catalog_metadata_list:
            db_update_data.append([book['allowSale'], book['isbn13']])

        offset += 1

    print('\n>> Data Updating...')
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_book_details SET flipkart_pod_status = $1 WHERE isbn = $2;"
            await connection.executemany(q, db_update_data)
            q = "UPDATE eg_book_details SET flipkart_pod_status = NULL WHERE isbn IS NULL;"
            await connection.execute(q)
    print('>> Data Updated!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())