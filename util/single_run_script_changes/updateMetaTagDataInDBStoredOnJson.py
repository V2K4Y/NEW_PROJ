from os import getenv, path
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg
import asyncio
from tornado.web import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    global_json_file_path = join(dirname(__file__), '../../static/json/l2_single_pages')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_whitelabel_clients ORDER BY ID;'
        db_result_clients = await connection.fetch(q)

    for row in db_result_clients:
        json_folder_path = "%s/%s" % (global_json_file_path, row["id"])
        if not path.exists(json_folder_path):
            continue

        async with pool.acquire() as connection:
            q = 'SELECT ID FROM eg_%s_exam_subscription WHERE level = 2 ORDER BY ID;' % row["id"]
            db_result_l2_ids = await connection.fetch(q)

        meta_tag_data = []
        for l2_ids in db_result_l2_ids:
            json_file_path = "%s/%s.json" % (json_folder_path, l2_ids['id'])
            if not path.exists(json_file_path):
                continue

            with open(json_file_path, 'r', encoding='utf-8') as f:
                file_data = f.read()

            if not file_data:
                continue

            meta_key_data = escape.json_decode(file_data)
            if 'meta_data' not in meta_key_data:
                continue

            meta_tag_data.append([l2_ids['id'], meta_key_data['meta_data']])
            with open(json_file_path, 'w', encoding='utf-8') as f:
                f.write(escape.json_encode({"page_data" : meta_key_data['page_data']}))

        if meta_tag_data:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_exam_subscription SET meta_tag_data = $2 WHERE ID = $1;" % row["id"]
                    await connection.executemany(q, meta_tag_data)
        print("Meta Data is updated Successfully for client %s!!!!" % row["id"])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())