'''
This utility creates a dump of the data in test-series, for consumption in forum.
'''

from dotenv import load_dotenv
from os import getenv, mkdir
from os.path import dirname, join, exists
import requests, csv
from collections import OrderedDict
import random, sys

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg
import json, time
import asyncio
from shutil import rmtree

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main(BANNED_L5_section_ids):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    CSV_DUMP_DATA = dict()
    TAXONOMY_DATA = dict()

    heading = ['L0_id', 'L1_id', 'L2_id', 'L3_id', 'L4_id', 'L5_id', 'L5_name', 'sec_id', 'sec_name', 'q_id', 'fid', 'qtmpl', 'lang_code', 'fname', 'q_string', 'q_option', 'ans_array', 'explanation']

    def getidTemplate(level, IID):
        x = "L%s_%s" % (level, IID)
        return x

    origin_wl_id = 1                                # Only take sections & tests owned by this whitelabel client
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT ET.ID
                FROM eg_tests AS ET
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                WHERE ET.section_id != ALL($1::int[]) AND ETM.origin_wl_id=$2;
                '''
            L5_ids = [i['id'] for i in await connection.fetch(q, BANNED_L5_section_ids, origin_wl_id)]

            N, last_update = len(L5_ids), time.time()
            for idx_l5, L5_id in enumerate(L5_ids):
                q = '''
                    SELECT
                        L0.ID as L0_id, L1.ID as L1_id, L2.ID as L2_id, L3.ID as L3_id, L4.ID as L4_id, L5.ID as L5_id,
                        L0.exam_name AS L0_name, L1.exam_name AS L1_name, L2.exam_name as L2_name, L3.section_name AS L3_name, L4.section_name AS L4_name, L5.test_name as L5_name,
                        L5.qdata, L5.answer
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L5.section_id = L4.ID
                    INNER JOIN eg_sections AS L3 ON L4.parent_id = L3.ID
                    INNER JOIN eg_exams AS L2 ON L3.exam_id = L2.ID
                    INNER JOIN eg_exams AS L1 ON L2.parent_id = L1.ID
                    INNER JOIN eg_exams AS L0 ON L1.parent_id = L0.ID
                    WHERE L5.ID=$1;
                    '''
                res = await connection.fetchrow(q, L5_id)

                qdata = json.loads(res['qdata'])
                answer = json.loads(res['answer'])
                CSV_DUMP_DATA[L5_id] = []

                for sec in qdata['sec_details']:
                    sec_id = sec['sec_id']
                    sec_name = sec['sec_name']
                    for que in sec['sec_questions']:
                        # Language dependant part
                        q_id = que['qid']
                        fid = que.get('fid', None)
                        qtmpl = que['qtmpl']
                        # Language independant part
                        if 'que' not in que:
                            continue

                        for lang_code, lang_handle in que['que'].items():
                            fname = lang_handle.get('fname', None)
                            q_string = lang_handle['q_string']
                            # Dumping option as |#%&@ separated
                            q_option = '|#%'.join(lang_handle['q_option'])
                            # Dumping ans_array as |#%&@ separated
                            ans_array = '|#%'.join([str(i) for i in answer[sec_id][q_id][lang_code][0]])
                            explanation = answer[sec_id][q_id][lang_code][1]

                            CSV_DUMP_DATA[L5_id].append([
                                getidTemplate(0, res['l0_id']),
                                getidTemplate(1, res['l1_id']),
                                getidTemplate(2, res['l2_id']),
                                getidTemplate(3, res['l3_id']),
                                getidTemplate(4, res['l4_id']),
                                getidTemplate(5, res['l5_id']),
                                res['l5_name'],
                                sec_id,
                                sec_name[lang_code],
                                q_id,
                                fid,
                                qtmpl,
                                lang_code,
                                fname,
                                q_string,
                                q_option,
                                ans_array,
                                explanation
                            ])

                            if time.time() - last_update > 2:
                                last_update = time.time()
                                print('Progress:', round(idx_l5/N*100, 2), end='\r')

            # Update taxonomy
            queries = [
                "SELECT ID, exam_name AS name FROM eg_exams WHERE level=0;",
                "SELECT ID, exam_name AS name FROM eg_exams WHERE level=1;",
                "SELECT ID, exam_name AS name FROM eg_exams WHERE level=2;",
                "SELECT ID, section_name AS name FROM eg_sections WHERE level=3 AND origin_wl_id=%s;" % origin_wl_id,
                "SELECT ID, section_name AS name FROM eg_sections WHERE level=4 AND origin_wl_id=%s;" % origin_wl_id,
                "SELECT ET.ID, ET.test_name AS name FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID WHERE ETM.origin_wl_id=%s;" % origin_wl_id
            ]
            for level, q in enumerate(queries):
                res = await connection.fetch(q)
                t_key = "L%s" % level
                TAXONOMY_DATA[t_key] = [[getidTemplate(level, i['id']), i['name']] for i in await connection.fetch(q)]
            print('Progress: 100', ' '*20)

    # Uniqueness Check for taxonomy ID
    uniqueness_check = set()
    for value in TAXONOMY_DATA.values():
        for data in value:
            key = data[0]
            if key in uniqueness_check:
                print('ERROR: Duplicate ID')
                sys.exit()
            uniqueness_check.add(key)
    print('Unique test passed')

    '''
    0        L0_id
    1        L1_id
    2        L2_id
    3        L3_id
    4        L4_id
    5        L5_id
    6        L5_name
    7        sec_id
    8        sec_name
    9        q_id
    10       fid
    11       qtmpl
    12       lang_code
    13       fname
    14       q_string
    15       q_option
    16       ans_array
    17       explanation
    '''

    DMP = 'anirban'
    if exists(DMP):
        rmtree(DMP)
    path1 = "%s/%s" % (DMP, 'test_data')

    mkdir(DMP)
    mkdir(path1)

    ################################################################################################
    # Dump Question
    all_rows = []
    for value in CSV_DUMP_DATA.values():
        all_rows.extend(value)
    print('Total rows:', len(all_rows))

    batch_size, N, last_update = 50000, len(all_rows), time.time()
    count_calculated_by_write = 0
    for batch_count, st_idx in enumerate(range(0, len(all_rows), batch_size)):
        batch_rows = all_rows[st_idx : st_idx + batch_size]
        path3 = "{0}/mega_dump_{1:0>2}.csv".format(path1, batch_count+1)
        with open(path3, 'w', encoding='utf8') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(heading)
            writer.writerows(batch_rows)
            count_calculated_by_write += len(batch_rows)
        if time.time() - last_update > 2:
            print("Progress:", round(st_idx/N*100, 2), end='\r')
    ################################################################################################

    ################################################################################################
    # Dump Taxonomy
    path4 = "%s/%s.sql" % (DMP, 'taxonomy_dat')
    all_rows = []
    escapeString = lambda x: x.replace("'", "\\'")      # Escape the single quotes in the string for safe SQL inserts
    for __, data1 in sorted(TAXONOMY_DATA.items(), key=lambda x:x[0][1]):
        for data2 in data1:
            all_rows.append("('%s', '%s')" % (escapeString(data2[0]), escapeString(data2[1])))
    all_rows = ',\n   '.join(all_rows)
    dump_str = "INSERT INTO wp_12_tst_series_lvl_info(lvl_id, name) VALUES \n   %s;" % all_rows
    with open(path4, 'w', encoding='utf8') as f:
        f.write(dump_str)

    print("Progress: 100", " "*10)
    print('count_calculated_by_write:', count_calculated_by_write)
    ################################################################################################


if __name__ == '__main__':
    # These section ids belong to the Olympiad section, whicg arent yet visible. So they can have urls having tcy online in them
    BANNED_L5_section_ids = [14214, 14215, 14217, 14218, 14221, 14222, 14224, 14225, 14229, 14231, 14232, 14235]

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(BANNED_L5_section_ids))