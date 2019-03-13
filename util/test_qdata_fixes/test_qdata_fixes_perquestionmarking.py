'''
This utlity transitions the data from previoius per sectional marking to per question marking.
Thus it operates in 2 phases.
    1. PHASE 1
        This part extract the ids of TCY data, and dumps it into a format the TCY repository's "exam_dump.js" could consume.

    2. PHASE 2
        This part reads the dump created by exam_dump.js, and does 2 things:
            a) For the data that belongs to TCY, it updates the corresponding max & neg marks
            b) For the data that belongs to Operations team, it makes the questions inherit data from sectional marking

        And in general, it deletes the key "q_mark" & "neg_mark" present in section, and
        adds additional key "max_mark" & "neg_mark" per question.
    
    Note:
        The rest of the code also expects 2 additional keys "slug_pos" & "slug_neg",
        which is enriched by "autoUpdateSectData.py"
'''

from dotenv import load_dotenv
from os import getenv, system
from os.path import dirname, join, exists
import requests
from collections import OrderedDict
from bs4 import BeautifulSoup, Comment
from uuid import uuid4

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, pickle, sys, subprocess, re, time, glob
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


def tcy_replace_logic(orig_sentence):
    # This is taken from the file "util/test_qdata_fixes_tcy_cleaner.py"
    sentence = orig_sentence
    regex_pattern = r"\b(tcy)[\d\+]*\b|\b(tcyonline)[\d\+]*\b"
    matches = re.finditer(regex_pattern, sentence, re.IGNORECASE)
    for mat in matches:
        if mat.group(1):
            target_word = "ABC"
            target_translation = [target_word[idx] if char.isupper() else target_word[idx].lower() for idx, char in enumerate(mat.group(1))]
            sentence = sentence[:mat.span()[0]] + ''.join(target_translation) + sentence[mat.span()[1]:]
        elif mat.group(2):
            target_word = "ABCNOLINE"
            target_translation = [target_word[idx] if char.isupper() else target_word[idx].lower() for idx, char in enumerate(mat.group(2))]
            sentence = sentence[:mat.span()[0]] + ''.join(target_translation) + sentence[mat.span()[1]:]
    return sentence


async def analysis_1(phase):
    '''
    This was the first step of the anaylysis to find out what is the nature of marks allotment in papers,
    where the sectional marking was 0.
    Its root cause was the fact that when marks were alloted, firstly a variable was referred in js files in Section Array: "secMarks",
    which after certain experiments was concluded to contain per question mark in that section.
    But later it was realized in some cases, that it was 0, leading to wrong marking in our site.
    So here we are tring to see the diversity that occurs at Question level marking, when sectional level marks turn out to be 0.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    if phase == 'PHASE_1':
        PHASE1_DS = dict()
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_sections AS ES ON ES.ID = ET.section_id ORDER BY ES.exam_id;"
                L5_ids = [i['id'] for i in await connection.fetch(q)]
                batch_size, N = 500, len(L5_ids)
                for st_idx in range(0, len(L5_ids), batch_size):
                    print("Progress:", round(st_idx/N*100, 2), end='\r')
                    q = '''
                        SELECT
                            L4.exam_id, L3.section_name AS L3_name, ET.test_name AS L5_name, ET.ID AS L5_id, ET.qdata
                        FROM
                            eg_tests AS ET
                        INNER JOIN
                            eg_sections AS L4
                        ON
                            L4.ID = ET.section_id
                        INNER JOIN
                            eg_sections AS L3
                        ON
                            L3.ID = L4.parent_id
                        WHERE
                            ET.ID = ANY($1::int[])
                        ORDER BY
                            L4.exam_id;
                        '''

                    L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                    for L5 in L5s:
                        qdata = json.loads(L5['qdata'])
                        for sec in qdata['sec_details']:
                            q_mark, neg_mark = sec['q_mark'], sec['neg_mark']
                            if q_mark == 0:
                                print('L2_ID: {0:<5} L3_name: {1:<25} L5_name: {2:<35} L5_id: {3}'.format(L5['exam_id'], L5['l3_name'], L5['l5_name'], L5['l5_id']))
                                PHASE1_DS[L5['l5_id']] = qdata['test_id']
                                break
                print("Progress: 100", " "*20)

        # Dump PHASE1_DS to recover test_id from L5_id
        with open('PHASE1_DS.json', 'w', encoding='utf-8') as f:
            f.write(json.dumps(PHASE1_DS))
        # Dump y.json to be used by exam_dump.js
        with open('../../tcy_online/dmp/y.json', 'w', encoding='utf-8') as f:
            f.write(json.dumps({'idontcare': list(PHASE1_DS.values())}))
        print('Total L5_ids', len(PHASE1_DS.keys()))
        print('Total Unique JS fids', len(set(PHASE1_DS.values())))

    if phase == 'PHASE_2':
        # Run exam_dump.js
        with open('PHASE1_DS.json', 'r', encoding='utf-8') as f:
            PHASE1_DS = json.loads(f.read())
        with open('../../tcy_online/dmp/JSON_MEGA.json', 'r', encoding='utf-8') as f:
            JSON_MEGA = json.loads(f.read())

        print('Total Unique JS Files', len(JSON_MEGA['idontcare'].keys()))
        print()

        missing_ids = set()
        for L5_id, js_fid in sorted(PHASE1_DS.items(), key=lambda x:x[0]):
            if js_fid not in JSON_MEGA['idontcare']:
                missing_ids.add(L5_id)
                continue

            ND = JSON_MEGA['idontcare'][js_fid]
            for idx_sec, node_sec in enumerate(ND):
                sec_perQuestMark = node_sec['perQuestMark']
                sec_negMark = node_sec['negMark']
                marks_diversity = {
                    'pos': dict(),
                    'neg': dict()
                }
                for idx_que, node_que in enumerate(node_sec['secQues']):
                    if node_que['maxMarks'] in marks_diversity['pos']:
                        marks_diversity['pos'][node_que['maxMarks']] += 1
                    else:
                        marks_diversity['pos'][node_que['maxMarks']] = 1
                    if node_que['negMarks'] in marks_diversity['neg']:
                        marks_diversity['neg'][node_que['negMarks']] += 1
                    else:
                        marks_diversity['neg'][node_que['negMarks']] = 1

                if len(marks_diversity['pos']) > 1 or len(marks_diversity['neg']) > 1:
                    print('L5_id:', L5_id)
                    print('JS FID:', js_fid)
                    print('sec_name:', node_sec['sectionName'])
                    print('sec_perQuestMark:', sec_perQuestMark)
                    print('sec_negMark:', sec_negMark)
                    print(json.dumps(marks_diversity, indent=4))
                    print('=========================\n')

        print('Total Missing:', missing_ids)


async def main(phase, db_commit):
    '''
    After analysis 1 now we would be having per question level marking from per sectional level marking.
    So now they are calculated from a variable "maxMarks" occuring inside Question Array.

    And below converts the question architecture from sectional to questional level marks.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    last_update = time.time()

    if phase == 'PHASE_1':
        JS_FIDS = []
        async with pool.acquire() as connection:
            async with connection.transaction():
                # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
                q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ETM.origin_source=19;"
                L5_ids = [i['id'] for i in await connection.fetch(q)]

                for idx_L5, L5_id in enumerate(L5_ids):
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    qdata = json.loads(await connection.fetchval(q, L5_id))
                    JS_FIDS.append(qdata['test_id'])
                    if time.time() - last_update > 2:
                        last_update = time.time()
                        print('Progress:', round(idx_L5/len(L5_ids)*100, 2), end='\r')
                print('Progress:', 100, ' '*50)

        print('Total JS FID:', len(JS_FIDS))
        print('Unique JS FID:', len(set(JS_FIDS)))

        JS_FIDS = list(set(JS_FIDS))
        # Dump y.json to be used by exam_dump.js
        with open('../../../tcy_online/dmp/y.json', 'w', encoding='utf-8') as f:
            f.write(json.dumps({'idontcare': JS_FIDS}))

    if phase == 'PHASE_2':
        with open('../../../tcy_online/dmp/JSON_MEGA.json', 'r', encoding='utf-8') as f:
            JSON_MEGA = json.loads(f.read())

        def confirmQuestionSimilarity(que_node, que_db, verbose=False):
            def stringCompare(str_node, str_db):
                filter_non_ascii = lambda x: "".join(i for i in x if ord(i)<128)
                filter_html_tags = lambda x: re.sub(r"<\s*[^>]*>", '', x)

                # For node string
                n_x1 = tcy_replace_logic(str_node)        # For replacing the TCY text occuring in text
                n_x2 = filter_html_tags(n_x1)             # For overlooking the difference in the links by stripping html tags (links get changes to the one pointing on our site)
                n_x3 = filter_non_ascii(n_x2)

                # For database string
                d_x1 = filter_html_tags(str_db)
                d_x2 = filter_non_ascii(d_x1)
                if verbose:
                    print('###\n', '#-->', repr(n_x3), '\n#-->', repr(d_x2), sep='')
                return  n_x3 == d_x2

            flags = []
            flags.append(stringCompare(que_node['qstring'], que_db['q_string']))
            for idx_opt, opt in enumerate(que_node['response']):
                flags.append(stringCompare(opt, que_db['q_option'][idx_opt]))
            if verbose:
                print('\n>>', flags)
            return all(flags)

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID FROM eg_tests;"
                L5_ids = [i['id'] for i in await connection.fetch(q)]
                for idx_L5, L5_id in enumerate(L5_ids):
                    # Read from Database
                    # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
                    q = "SELECT ET.qdata, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID AND ET.ID=$1;"
                    L5 = await connection.fetchrow(q, L5_id)
                    qdata = json.loads(L5['qdata'])
                    #####################################################
                    # Update "qdata"
                    # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
                    if L5['origin_source'] == 19:
                        '''
                        # There are some exceptional cases where URL was not formed correctly, due to which its tcyonline URL is not correctly escaped.
                        # Therefore these tests also have broken links
                        if qdata['test_id'] == '185207':
                            continue
                        '''
                        ND = JSON_MEGA['idontcare'][qdata['test_id']]
                        for idx_sec, sec in enumerate(qdata['sec_details']):
                            # Delete the keys "q_mark" & "neg_mark" that exist at section level. Their nature as shown in JS file is unknown
                            # But to a certain extent, its analogous existing at question level is known.
                            sec.pop('q_mark')
                            sec.pop('neg_mark')
                            for idx_que, que_db in enumerate(sec['sec_questions']):
                                que_node = ND[idx_sec]['secQues'][idx_que]
                                if confirmQuestionSimilarity(que_node, que_db):
                                    que_db['max_marks'] = float(que_node['maxMarks'])
                                    que_db['neg_marks'] = float(que_node['negMarks'])
                                else:
                                    print("ERROR: Question didn't match")
                                    print('L5_id:', L5_id)
                                    print('JS file_id:', qdata['test_id'])
                                    print('JS filepath:', glob.glob('../../../tcy_online/dmp/js/*/%s.js' % qdata['test_id'])[0].replace("\\", '/'))
                                    print('Section:', sec['sec_name'])
                                    print('Qno.:', idx_que+1)
                                    print('********************\n')
                                    print(que_node['qstring'])
                                    print(que_node['response'])
                                    print('=============================')
                                    print(que_db['q_string'])
                                    print(que_db['q_option'])
                                    print('\n*********************\n')
                                    confirmQuestionSimilarity(que_node, que_db, True)
                                    sys.exit()
                    elif L5['origin_source'] == 2:
                        # VERSION UPDATE: "origin_source" idea has changed. New column "origin_wl_id" is added. Refer to "util/createTables.py"
                        for idx_sec, sec in enumerate(qdata['sec_details']):
                            max_marks = sec.pop('q_mark')
                            neg_marks = sec.pop('neg_mark')
                            for idx_que, que_db in enumerate(sec['sec_questions']):
                                que_db['max_marks'] = max_marks
                                que_db['neg_marks'] = neg_marks
                    else:
                        print("ERROR: Origin source unknown")
                        sys.exit()
                    #####################################################
                    # Update Database
                    if db_commit:
                        qdata = json.dumps(qdata)
                        q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                        await connection.execute(q, qdata, L5_id)
                    #####################################################

                    if time.time() - last_update > 2:
                        last_update = time.time()
                        print('Progress:', round(idx_L5/len(L5_ids)*100, 2), end='\r')

                print('Progress:', 100, ' '*50)


if __name__ == '__main__':
    if 0:
        phase = 'PHASE_2'
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main(phase, db_commit=False))
    else:
        """
        a1 = '''<font face=Arial size=2>In the figure, AOB is a diameter of the circle with centre O. CD is the perpendicular bisector of OA. Which of the angles x, y, z and w is/are equal to 30<sup>o</sup>?</font><br /><br /><img src=https://www.tcyonline.com/onlinetest/MQB_Practice_Test_18/wbqf148839_920.png border=0 align=middle  width=246   height=224  />'''
        a2 = '''<font face=Arial size=2>In the figure, AOB is a diameter of the circle with centre O. CD is the perpendicular bisector of OA. Which of the angles x, y, z and w is/are equal to 30<sup>o</sup>?</font><br /><br /><img src=https://testseries.edugorilla.com/static/media/qdump/3b1ef5d18be694e40e92e16230927dab/31c23a3c1ec20e7253c0f9c09d883bce.png border=0 align=middle  width=246   height=224  />'''
        print(stringCompare(a1, a2))
        """
        pass