import os
import asyncio
import asyncpg
from dotenv import load_dotenv
from subprocess import call
from datetime import datetime
from tornado import escape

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



async def main():
    current_affair_docx_folder = "current_affair/docx"
    current_affair_html_folder = "current_affair/html"
    
    if not os.path.exists(current_affair_docx_folder):
        os.makedirs(current_affair_docx_folder)
    if not os.path.exists(current_affair_html_folder):
        os.makedirs(current_affair_html_folder)
        
    to_date = datetime.strptime('2023-01-01', '%Y-%m-%d').date()
    from_date = datetime.strptime('2023-03-31', '%Y-%m-%d').date()
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        q = '''
            SELECT title_1 AS title, content_1 
            FROM eg_current_affairs 
            WHERE target_date BETWEEN $1 AND $2 AND origin_wl_id=1
            ORDER BY ID ASC;
            '''
        db_result = await connection.fetch(q, to_date, from_date)
        for current_affair_data in db_result:
            title = current_affair_data['title']
            print("Generating Docx File Of :- ", title)
            content = escape.json_decode(current_affair_data['content_1'])
            current_affair_doc_file = "%s/%s.docx" % (current_affair_docx_folder, title)
            file_path_html = "%s/%s.html" % (current_affair_html_folder, title)
            str_html = ''
            # Creating html file to convert into the docx
            str_html = ''.join(content)
            with open(file_path_html, 'a', encoding='utf-8') as f:
                f.write(str_html)

            # Converting html file into the docx
            cmd = ['pandoc', file_path_html, '-f', 'html', '-t', 'docx', '-o', current_affair_doc_file, '--mathjax']
            call(cmd)
            # Removing HTML File
            os.remove(file_path_html)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())