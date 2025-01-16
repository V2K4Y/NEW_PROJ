import os
from dotenv import load_dotenv
import asyncpg, asyncio, re
from tornado import escape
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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    privilege_client_id = 1

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, content_1 
            FROM eg_current_affairs 
            WHERE origin_wl_id = $1 AND origin_source = $2;
            '''
        db_response_current_affair = await connection.fetch(q, privilege_client_id, 'affairscloud')
        async with connection.transaction():
            for row in db_response_current_affair:
                current_affairs_aticles_list = escape.json_decode(row['content_1'])
                for index in range(len(current_affairs_aticles_list)):
                    try:
                        soup = BeautifulSoup(current_affairs_aticles_list[index], 'html.parser')
                        html_content = soup('p')

                        for html_data in html_content:
                            for anchor_tag in html_data("a"):
                                # Added check to avoid the removel of required content available in anchor tag
                                if re.search(r"read\s*full\s*news", anchor_tag.get_text(strip=True).lower()):
                                    anchor_tag.decompose()
                                
                        current_affair_list = [str(html_data) for html_data in html_content]
                        current_affairs_aticles_list[index] = ''.join(current_affair_list)
                    except Exception as e:
                        print("Error: ", e)
                        continue

                print(">>>> Updating row no %s" % row['id'])
                q = "UPDATE eg_current_affairs SET content_1 = $1 WHERE ID = $2;"
                await connection.execute(q, escape.json_encode(current_affairs_aticles_list), row['id'])
    
    print("Current Affairs Updated Successfully!!!!!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())