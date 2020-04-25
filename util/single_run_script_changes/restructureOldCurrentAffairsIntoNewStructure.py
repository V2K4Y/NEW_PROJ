import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = 'SELECT ID, content FROM eg_current_affairs ORDER BY ID;'
        result = await connection.fetch(q)
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            for res in result:
                content = restructureCAcontent(res['content'])
                q = 'UPDATE eg_current_affairs SET content=$1 WHERE ID=$2;'
                await connection.execute(q, content, res['id'])
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())