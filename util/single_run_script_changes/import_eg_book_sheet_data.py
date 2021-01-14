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


async def main():
    # Repro URL to fetch listed products list.
    get_data_url = os.getenv('REPRO_CATALOGUE_URL')
    req_headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer %s' % os.getenv('REPRO_API_TOKEN')
    }
    # Prepare request body data to be sent in the request.
    req_data = {
        "searchText": "",
        "publisherList": ["EduGorilla Community Pvt.Ltd"],
        "partnerList": [],
        "channelList": [],
        "lobList": [],
        "contentAvailList": [],
        "listedUnListedlist": [],
        "sellableNonSellablelist": [],
        "genreList": [],
        "reviewNeededlist": [],
        "partnerCACodeList": [],
        "reviewFieldList": [],
        "b2bNonb2blist": [],
        "primarySecondarylist": [],
        "size": 1000,
        "offset": 1
    }

    async with aiohttp.ClientSession() as session:
        res = await session.post(get_data_url, headers = req_headers, data=escape.json_encode(req_data))
        res_data = await res.json()

    db_update_data = list()
    if res_data['status']:
        print(">> Total %s books data recieved" % res_data['data']['total'])
        # Restructure data to update in database table.
        for book in res_data['data']['catalogMetadataDTOList']:
            db_update_data.append([book['price'], book['allowSale'], book['isbn13']])

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_book_details SET price = $1, flipkart_pod_status = $2 WHERE isbn = $3;"
            await connection.executemany(q, db_update_data)
            print('>> Data Updated!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())