'''
This scripts corrects following cases:
    1. To replace the shortcodes on superscript & subscript for questions that were uploaded when that
        part was not automatically fixed in question submit.
    2. To fix the negative marking in UPSC from 1/3 to 2/3.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import json, re

dotenv_path = join(dirname(__file__), '../../.env')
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


async def UPSC_marks_corrector():
    '''
    1. Aggregate data for analysis
    2. Display for visual verification by user
    3. Update database
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Part 1
    L5_ids = set()
    stat_neg, stat_qmark = dict(), dict()
    L5_OI = set()
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Aggregate the L5_ids
            q1 = "SELECT ID FROM eg_exams WHERE parent_id=$1 AND level=2;"
            L2_ids = [i['id'] for i in await connection.fetch(q1, 75)]
            for L2_id in L2_ids:
                q2 = "SELECT ID FROM eg_sections WHERE exam_id=$1 AND level=4;"
                L4_ids = [i['id'] for i in await connection.fetch(q2, L2_id)]
                for L4_id in L4_ids:
                    q3 = "SELECT L1.ID FROM eg_tests AS L2 INNER JOIN (SELECT ID, origin_source FROM eg_test_meta) AS L1 ON L1.ID = L2.ID  WHERE L2.section_id=$1 AND L1.origin_source=2;"
                    res = [i['id'] for i in await connection.fetch(q3, L4_id)]
                    L5_ids |= set(res)
            # Chek the papers with negative marks 1/3
            for L5_id in L5_ids:
                # Read from database
                q4 = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = await connection.fetchval(q4, L5_id)
                # Decode json
                qdata = json.loads(qdata)
                # Replace the shortcodes
                for section in qdata['sec_details']:
                    if section['q_mark'] in stat_qmark:
                        stat_qmark[section['q_mark']] += 1
                    else:
                        stat_qmark[section['q_mark']] = 1
                    if section['neg_mark'] in stat_neg:
                        stat_neg[section['neg_mark']] += 1
                    else:
                        stat_neg[section['neg_mark']] = 1
                    if section['neg_mark'] == 0.33:
                        L5_OI.add(str(L5_id))

    print('Total L5 in L1_id 75:', len(L5_ids))
    print(L5_ids)
    print('stat_neg', json.dumps(stat_neg, indent=4))
    print('stat_qmark', json.dumps(stat_qmark, indent=4))
    print('L5_OI', L5_OI)

    # Part 2
    if L5_OI:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT
                        L5.ID, L1.exam_name AS L1_name, L2.exam_name AS L2_name, L3.section_name AS L3_name, L4.section_name AS L4_name, L5.L5_name
                    FROM
                        eg_sections AS L4
                    INNER JOIN (
                        SELECT
                            ID, test_name AS L5_name, section_id
                        FROM
                            eg_tests
                        WHERE ID IN (%s)
                    ) AS L5
                    ON
                        L4.ID = L5.section_id
                    INNER JOIN (
                        SELECT
                            ID, section_name, exam_id
                        FROM
                            eg_sections
                    ) L3
                    ON
                        L4.parent_id = L3.ID
                    INNER JOIN (
                        SELECT
                            ID, exam_name, parent_id
                        FROM
                            eg_exams
                    ) AS L2
                    ON
                        L2.ID = L3.exam_id
                    INNER JOIN (
                        SELECT
                            ID, exam_name, parent_id
                        FROM
                            eg_exams
                    ) AS L1
                    ON
                        L1.ID = L2.parent_id
                '''
                res = await connection.fetch(q % ','.join(L5_OI))
                for i in res:
                    print(i)

    # Part 3
    if 0 and L5_OI:
        async with pool.acquire() as connection:
            async with connection.transaction():
                for L5_id in L5_OI:
                    L5_id = int(L5_id)
                    # Read from database
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    qdata = await connection.fetchval(q, L5_id)
                    # Decode json
                    qdata = json.loads(qdata)
                    # update the negative marks
                    for section in qdata['sec_details']:
                        if section['neg_mark'] == 0.33:
                            section['neg_mark'] = 0.66
                    # Encode json
                    qdata = json.dumps(qdata)
                    # Update into database
                    q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                    await connection.execute(q, qdata, L5_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(UPSC_marks_corrector())