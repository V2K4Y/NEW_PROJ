'''
The main idea behind this utility is to keep checking total media qdump urls present in "q_string" & "q_option".
It also check the status code to verify their state.

Lots of manipulations are done to verify that anu change in contet doesn't breaks it. This script can thus help to compare the state of links,
before and after the change.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re, time, pickle
import asyncio, threading
from queue import Queue
from collections import OrderedDict
from urllib.parse import urlparse


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def get_orderd_dict_from_queue(q):
    ins = dict()
    while not q.empty():
        data = q.get()
        if data in ins:
            ins[data] += 1
        else:
            ins[data] = 1
    if all(map(lambda x: True if isinstance(x, int) else x.isdigit(), ins.keys())):
        order = OrderedDict(sorted(((key, value) for key, value in ins.items()), key=lambda x: int(x[0])))
        return order
    return ins


async def main(BANNED_L5_section_ids):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    LINKS = set()

    # Count links
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ET.section_id != ALL($1::int[]);"
            L5_ids = [i['id'] for i in await connection.fetch(q, BANNED_L5_section_ids)]

            def getLinks(x):
                y = re.findall(r"(https\:\/\/testseries\.edugorilla\.com\/static/\media\/qdump\/[\w.&-]+\/[\w.]+)", x)
                if y:
                    return set(y)
                return set()

            BATCH_SIZE, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), BATCH_SIZE):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + BATCH_SIZE])
                for L5 in L5s:
                    qdata = json.loads(L5['qdata'])
                    for sec in qdata['sec_details']:
                        for que in sec['sec_questions']:
                            LINKS |= getLinks(que['q_string'])
                            for ijk in que['q_option']:
                                LINKS |= getLinks(ijk)
            print("Progress:", 100, ' '*10, '\n')

    print('Total "testseries.edugorilla.com/static/media/qdump/*/*" links:', len(LINKS), '\n')

    # Domain analysis
    queue_domain = Queue()
    for url in LINKS: queue_domain.put(urlparse(url).netloc)
    order_domain = get_orderd_dict_from_queue(queue_domain)
    print(json.dumps(order_domain, indent=4))

    # Active link analysis
    if 0:
        def getStatus(url, queue_status):
            try:
                # While runing on server, switch to localhost for quick response
                url = url.replace('https://testseries.edugorilla.com', 'http://localhost:8000')
                s_code = requests.head(url, timeout=10).status_code
                queue_status.put(s_code)
            except Exception:
                print('>> Exception at URL:', url)

        queue_status = Queue()
        total_files = list(LINKS)

        BATCH_SIZE = 100
        curr_batch, steps = 0, len(total_files)/BATCH_SIZE

        for idx1 in range(0, len(total_files), BATCH_SIZE):
            threads, batch_percent = [], round((curr_batch+1)/steps*100, 2)
            for fl in total_files[idx1:idx1+BATCH_SIZE]:
                t = threading.Thread(target=getStatus, args=(fl, queue_status))
                threads.append(t)
            for t in threads: t.start()
            for t in threads: t.join()
            curr_batch += 1
            print("Progress:", batch_percent, end='\r')
        print("Progress:", 100, ' '*10, '\n')

        order_status = get_orderd_dict_from_queue(queue_status)
        print(json.dumps(order_status, indent=4))


if __name__ == '__main__':
    # These section ids belong to the Olympiad section, whicg arent yet visible. So they can have urls having tcy online in them
    BANNED_L5_section_ids = [14214, 14215, 14217, 14218, 14221, 14222, 14224, 14225, 14229, 14231, 14232, 14235]

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(BANNED_L5_section_ids))



