'''
The idea of this utility is to find test papars that have Arial 2 less than 95%
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import asyncpg
import asyncio
import json, time
import random

dotenv_path = join(dirname(__file__), '../../.env')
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


async def main():
    json_dump = "json_arial_insight.json"
    missing_lang_in_l5_ids = [10461, 10470, 10483, 10532]
    if not exists(json_dump):
        pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
        insight = dict()
        last_update = 0
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID FROM eg_tests WHERE ID != ALL($1::int[]);"
                L5_ids = [_['id'] for _ in await connection.fetch(q, missing_lang_in_l5_ids)]
                for lid_idx, lid in enumerate(L5_ids):
                    q = "SELECT qdata, answer FROM eg_tests WHERE ID=$1;"
                    res = await connection.fetchrow(q, lid)
                    qdata = json.loads(res['qdata'])
                    answer = json.loads(res['answer'])

                    keys_to_remove = [r' size=2 face=Arial', r' face=Arial size=2']
                    count_found = 0
                    total_questions = 0

                    for sec in qdata['sec_details']:
                        total_questions += len(sec['sec_questions'])
                        for que in sec['sec_questions']:
                            que_dump, ans_dump = "", ""
                            for lang_code, lang_handle in que['que'].items():
                                que_dump += lang_handle['q_string'] + " " + ", ".join(lang_handle['q_option']) + "   "
                                ans_dump += answer[sec['sec_id']][que['qid']][lang_code][1] + "   "
                            if keys_to_remove[0] in que_dump or keys_to_remove[1] in que_dump:
                                count_found += 1
                            elif keys_to_remove[0] in ans_dump or keys_to_remove[1] in ans_dump:
                                count_found += 1
                    insight[lid] = {
                        'count_found': count_found,
                        'total_questions': total_questions,
                        }
                    if time.time() - last_update > 2:
                        print('Progress:', round((lid_idx+1)/len(L5_ids)*100, 2), end='\r')
                        last_update = time.time()

        with open(json_dump, 'w') as f:
            f.write(json.dumps(insight))

    with open(json_dump, 'r') as f:
        insight = json.loads(f.read())
    
    # Breakdown distribution
    step_count = 5
    steps = [[[i*step_count+1, i*step_count+step_count], 0, []] for i in range(100//step_count)]
    # First & last adjustment
    steps[0][0][0] = 1
    steps[-1][0][1] = 99
    steps = [[0, 0, []], *steps, [100, 0, []]]
    for key, value in insight.items():
        if value['total_questions'] == 0:
            print(key, '-->', value)
            continue
        percent = (value['count_found'] / value['total_questions'])*100
        if percent == 0:
            steps[0][1] += 1
            steps[0][2].append(key)
        elif percent == 100:
            steps[-1][1] += 1
            steps[-1][2].append(key)
        else:
            for step in steps[1:-1]:
                if step[0][0] < percent <= step[0][1]:
                    step[1] += 1
                    step[2].append(key)
                    break
    for idx, step in enumerate(steps):
        random.shuffle(step[2])
        ids = [int(i) for i in step[2][:10]]
        if idx == 0 or idx == len(steps) - 1:
            print("{0}%".format(step[0]), '-->', step[1], ' | ', ids)
        else:
            print("{0}% - {1}%".format(step[0][0], step[0][1]), '-->', step[1], ' | ', ids)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())