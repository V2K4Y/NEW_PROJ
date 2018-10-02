from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import json, re

dotenv_path = join(dirname(__file__), '../.env')
load_dotenv(dotenv_path)


import asyncpg
import json
import asyncio

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def replaceSupSub(x):
    # Replacing superscript
    matches = re.findall(r"\[\[(.*?)\]\]", x)
    for mat in matches:
        x = x.replace("[[%s]]"%mat, "<sup>%s</sup>"%mat)
    # Replacing subscript
    matches = re.findall(r"\(\((.*?)\)\)", x)
    for mat in matches:
        x = x.replace("((%s))"%mat, "<sub>%s</sub>"%mat)
    return x


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    que_replace, L5_replace = 0, set()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_test_meta WHERE origin_source=2;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]

            for L5_id in L5_ids:
                # Read from database
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = await connection.fetchval(q, L5_id)
                # Decode json
                qdata = json.loads(qdata)
                # Replace the shortcodes
                for section in qdata['sec_details']:
                    for idx, que in enumerate(section['sec_questions']):
                        if que['q_string'] != replaceSupSub(que['q_string']) or [replaceSupSub(q) for q in que['q_option']] != que['q_option']:
                            que_replace += 1
                            L5_replace.add(L5_id)
                        section['sec_questions'][idx]['q_string'] = replaceSupSub(que['q_string'])
                        section['sec_questions'][idx]['q_option'] = [replaceSupSub(q) for q in que['q_option']]
                # Encode json
                qdata = json.dumps(qdata)
                # Update into database
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, L5_id)

    print('Content team papers:', len(L5_ids))
    print('L5 that need replacements:', len(L5_replace))
    print('Questions that need replacements:', que_replace)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())