import os, sys
from dotenv import load_dotenv
import asyncpg, asyncio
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

def fixQdata(qdata):
    had_issue, qdata = False, escape.json_decode(qdata)
    for section in qdata['sec_details']:
        section_topics = section.get('sec_topic')
        for que_node in section['sec_questions']:
            if 'qt_id' in que_node:
                if not section_topics or que_node['qt_id'] not in section_topics:
                    had_issue = True
                    del que_node['qt_id']

    return had_issue, escape.json_encode(qdata)


async def main(test_id):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
        qdata = await connection.fetchval(q, test_id)
        if not qdata:
            print('>> Please provide valid test ID')
            return

    had_issue, qdata = fixQdata(qdata)
    if had_issue:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET qdata = $1 WHERE ID = $2;"
                await connection.execute(q, qdata, test_id)
                print('>> Fixed Qdata for Test ID: %s' % test_id)


if __name__ == '__main__':
    if len(sys.argv) == 2:
        test_id = int(sys.argv[1])
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main(test_id))
    else:
        print(">> Please provide 1 test ID.")