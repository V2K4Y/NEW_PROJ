'''
The main idea behind this utility is to replace the extra whitespace with &nbsp;
It does this in a very sophisticated and accurate manner. Its algorithm is extensively described below.
It heart beats in the function: "updateSpaceAlgo()"
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict
from bs4 import BeautifulSoup, Comment
from uuid import uuid4

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re, sys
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


def updateSpaceAlgo(x):
    def subStringReplace(original, replacement, span):
        return original[:span[0]] + replacement + original[span[1]:]

    # Strip html comments (some options have styles mentioned in comments)
    comments_cleaned = re.sub(r"<!--[\s\S]*?-->", '', x)

    whitespace_cleaned = comments_cleaned

    # Replace all the html tags with a hex opcode
    symbol_dictionary = dict()
    msg = ""
    while True:
        match = re.search(r"(<\s*[^>]*>)", whitespace_cleaned)
        if match:
            key = match.group(0)
            new_key = uuid4().hex
            msg += "\n## {0} ==> {1}".format(repr(key), repr(new_key))
            if new_key in symbol_dictionary:
                print("Impossible event has occured. World will get destroyed now. (55)")
                sys.exit()
            symbol_dictionary[new_key] = key
            whitespace_cleaned = subStringReplace(whitespace_cleaned, new_key, match.span())
        else:
            break
    if msg and 0:
        print('\n=============%s\n=============\n' % msg)

    # Clean the modified string of any space
    while True:
        match = re.search(r"[ ]{2,}", whitespace_cleaned)
        if match:
            nbsp_shadow = '&nbsp;' * len(match.group(0))
            whitespace_cleaned = subStringReplace(whitespace_cleaned, nbsp_shadow, match.span())
        else:
            break
    
    # Replace the hex opcode with actual key
    for opcode, text in symbol_dictionary.items():
        if len(whitespace_cleaned.split(opcode)) != 2:
            print("Impossible event has occured. World will get destroyed now. (76)")
            sys.exit()
        whitespace_cleaned = whitespace_cleaned.replace(opcode, text)

    return whitespace_cleaned


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ETM.origin_source=2;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]

            for L5_id in L5_ids:
                print('**********************\nL5: %s\n' % L5_id)
                q = "SELECT qdata, answer FROM eg_tests WHERE ID=$1;"
                res = await connection.fetchrow(q, L5_id)

                qdata = json.loads(res['qdata'])
                answer = json.loads(res['answer'])

                for idx_sec, sec in enumerate(qdata['sec_details']):
                    for idx_que, que in enumerate(sec['sec_questions']):
                        if 0:
                            # This was for initial testing
                            q_string = updateSpaceAlgo(que['q_string'])
                            q_option = [updateSpaceAlgo(opt) for opt in que['q_option']]
                            #####################################
                            if q_string != que['q_string']:
                                print('q_string', repr(L5_id), repr(idx_sec+1), repr(idx_que+1), que['q_string'].encode(), '\n==================\n', q_string.encode(), '\n%%%%%%%%%%%%%%%%%%\n\n')
                            if q_option != que['q_option']:
                                print('q_option', repr(L5_id), repr(idx_sec+1), repr(idx_que+1), str(que['q_option']).encode(), '\n==================\n', str(q_option).encode(), '\n%%%%%%%%%%%%%%%%%%\n\n')
                            #####################################
                            que['q_string'] = q_string
                            que['q_option'] = q_option
                            answer[sec['sec_id']][que['qid']][1] = updateSpaceAlgo(answer[sec['sec_id']][que['qid']][1])
                        else:
                            que['q_string'] = updateSpaceAlgo(que['q_string'])
                            que['q_option'] = [updateSpaceAlgo(opt) for opt in que['q_option']]
                            answer[sec['sec_id']][que['qid']][1] = updateSpaceAlgo(answer[sec['sec_id']][que['qid']][1])

                qdata = json.dumps(qdata)
                answer = json.dumps(answer)

                if db_commit:
                    q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                    await connection.execute(q, qdata, answer, L5_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))