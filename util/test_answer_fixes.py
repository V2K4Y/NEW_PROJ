from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
import asyncpg
import json
import asyncio
import json

dotenv_path = join(dirname(__file__), '../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


'''
Objective:
    # Phase 1
        1. In column 'answer'
            > Change the keys of this dictionary from section name to section id
        2. In column 'answer' change values of ans_array from 'str' to 'int'
    # Phase 2
        1. Remaps the `sect_data` key to sec_id from sec_name
        2. Converts 'answer' array ([0, 0, 1, 0]) to contain answer as well as explanation
            [answer, explanation]
            E.g.: [[0, 0, 1, 0], "wow !!! you were expecting explanation here."]
 '''
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests"
            L5_rows = await connection.fetch(q)

    total = len(L5_rows)
    for idx, L5 in enumerate(L5_rows):
        async with pool.acquire() as connection:
             async with connection.transaction():
                if 0:
                    # Phase 1 change that was spotted much earlier
                    q = 'SELECT qdata, answer FROM eg_tests WHERE ID=$1'
                    data = await connection.fetchrow(q, L5['id'])
                    qdata = json.loads(data['qdata'])
                    answer = json.loads(data['answer'])

                    # key fix
                    sec_name_id_mapping = {sec['sec_name']: sec['sec_id'] for sec in qdata['sec_details']}
                    new_answer = dict()
                    for sec_name, sec_data in answer.items():
                        new_answer[sec_name_id_mapping[sec_name]] = sec_data

                    # datatype str to int conversion
                    for sec_id in new_answer.keys():
                        for qid in new_answer[sec_id].keys():
                            ans = new_answer[sec_id][qid]
                            new_answer[sec_id][qid] = [int(a) for a in ans]

                    new_answer = json.dumps(new_answer)
                    # Update into the table
                    q = "UPDATE eg_tests SET answer=$1 WHERE ID=$2;"
                    await connection.execute(q, new_answer, L5['id'])
                    if idx%100 == 0:
                        print("Progress:", round((idx+1)*100/total, 2), end='\r')
                else:
                    # Phase 2 change that was realized later
                    q = 'SELECT qdata, answer, sect_data FROM eg_tests WHERE ID=$1'
                    data = await connection.fetchrow(q, L5['id'])
                    qdata = json.loads(data['qdata'])
                    answer = json.loads(data['answer'])
                    sect_data = json.loads(data['sect_data'])

                    # key fix in sect_data
                    sec_name_id_mapping = {sec['sec_name']: sec['sec_id'] for sec in qdata['sec_details']}
                    new_sect_data = dict()
                    for sec_name, _ in sect_data.items():
                        new_sect_data[sec_name_id_mapping[sec_name]] = _

                    # answer fix
                    for sec_id, sec_data in answer.items():
                        for qid in answer[sec_id].keys():
                            answer[sec_id][qid] = [answer[sec_id][qid], ""]

                    new_answer = json.dumps(answer)
                    new_sect_data = json.dumps(new_sect_data)
                    # Update into the table
                    q = "UPDATE eg_tests SET answer=$1, sect_data=$2 WHERE ID=$3;"
                    await connection.execute(q, new_answer, new_sect_data, L5['id'])
                    if idx%100 == 0:
                        print("Progress:", round((idx+1)*100/total, 2), end='\r')
    print("Progress: 100")


async def generate_answer_array():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    L5_id = 5501

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT qdata, answer FROM eg_tests WHERE ID=$1"
            res = await connection.fetchrow(q, L5_id)

    qdata = json.loads(res['qdata'])
    answer = json.loads(res['answer'])
    for sec in qdata['sec_details']:
        print('\nSEC_NAME:', sec['sec_name'])
        for idx, que in enumerate(sec['sec_questions']):
            print("{0:0>2} : {1}".format(idx+1, answer[sec['sec_id']][que['qid']]))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(generate_answer_array())