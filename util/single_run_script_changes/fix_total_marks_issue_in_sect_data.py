'''
Main idea behind this utility were to fix 2 issues
    1. When some keys went missing due to the repeated section name, they went missing in sect_data of eg_tests as well.
    2. Dut to the non-ending fraction, overall total marks for a question paper were not coming in true sense.
So this utility creates a fresh entry for the column "sect_data" in eg_tests.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict
from datetime import datetime
from dateutil import tz
from tornado import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json
import asyncio
from fractions import Fraction
import traceback, sys


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def marks_varialtions():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    OVERALL_L5s = set()
    insight = {'max_marks': set(), 'neg_marks': set()}
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ET.ID FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ETM.origin_source=2;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]
            batch_size, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    print(repr(L5['id']))
                    if L5['id'] != 3401:
                        continue
                    OVERALL_L5s.add(L5['id'])
                    qdata = json.loads(L5['qdata'])
                    for sec in qdata['sec_details']:
                        for que_db in sec['sec_questions']:
                            insight['max_marks'].add(que_db['max_marks'])
                            insight['neg_marks'].add(que_db['neg_marks'])
            print("Progress: 100", " "*20)
    print(len(OVERALL_L5s))
    insight['max_marks'] = list(insight['max_marks'])
    insight['neg_marks'] = list(insight['neg_marks'])
    print(json.dumps(insight, indent=4))


async def main(db_commit, verbose=False, fix_marks_issue_due_to_dtc=False):
    #######################################
    # Decimal to Rational number mapping so as to follow precise marking evaluation & total marks
    DECIMAL_RATIONAL_NUMBER_MAP = {
        1.33: Fraction(4, 3),
        1.3333: Fraction(4, 3),
        0.33: Fraction(1, 3),
        0.3333: Fraction(1, 3),
        0.66: Fraction(2, 3),
        0.6666: Fraction(2, 3)
    }
    def dec_rational_bridge(x):
        if x in DECIMAL_RATIONAL_NUMBER_MAP:
            return DECIMAL_RATIONAL_NUMBER_MAP[x]
        return Fraction(x)
    #######################################
    def get_orig_ordered_data(sect_data):
        ordered_data = OrderedDict()
        for k1 in sorted(sect_data.keys()):
            ordered_data[k1] = OrderedDict()
            # after changing the keys in sect_data from "q_mark" to "max_marks". It can give false alarms. So accomodating accordingly.
            val = sect_data[k1].pop('q_mark', None)
            if val is not None:
                sect_data[k1]['max_marks'] = val
            ###########################
            for k2 in sorted(sect_data[k1].keys()):
                ordered_data[k1][k2] = sect_data[k1][k2]
        return json.dumps(ordered_data)
    #######################################

    CRON_ID = 2
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            '''
            Until some errors are fixed, we cannot do it for all test papers, as key errors will arise
                > Key errors arise because when converting from sec_name to sec_id, same name lead to key error
            '''
            q = "SELECT MAX(date_created) FROM eg_cron_services_log WHERE cron_id = $1;"
            last_updated_date = await connection.fetchval(q, CRON_ID)

            # We are checking for two columns here last_date_marks_updated and last_updated.
            # last_date_marks_updated is updated when total marks for a test are updated from wl admin content edit.
            # last_updated is updated when any question is added or edited to a test.
            if fix_marks_issue_due_to_dtc:
                q = '''
                    SELECT ET.id, ET.sect_data
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.id = ET.id
                    WHERE ETM.last_updated IS NULL AND ETM.last_date_marks_updated IS NULL
                    '''
                db_result_l5s_sect_data = await connection.fetch(q) # Selected all test IDs where sect_data max_marks are stored in repetitive form after decimal.
                L5_ids = set()
                for l5 in db_result_l5s_sect_data:
                    if l5['sect_data'] is not None:
                        sect_data = escape.json_decode(l5['sect_data'])
                        for value in sect_data.values():
                            if type(value['max_marks']) == float and len(str(value['max_marks']).split('.')[1]) > 4:
                                L5_ids.add(l5['id'])
                L5_ids = list(L5_ids)
            else:
                q = '''
                SELECT ID
                FROM eg_test_meta
                WHERE last_date_marks_updated >= $1 OR last_updated >= $1;
                '''
                L5_ids = [i['id'] for i in await connection.fetch(q, last_updated_date)]
            


    def get_cat_marking_data_format(marks):
        # This conversion should be the same as followed in handlers/admin.py in POST request for function "QuestionSubmit()"
        xx1 = dec_rational_bridge(marks)
        xx2 = float(round(xx1, int(getenv('MARKS_MAX_DECIMAL_PLACES'))))
        if xx2.is_integer():
            return int(xx2)
        return xx2


    def preserveSectionTotalMarkDecimal(q_count, total_marks):
        # There are some exams that have sections having full marks non-integer which need to be preserved.
        # We identify such sections with the tuple: (question count, total marks). E.g: test id - 30637, 30703
        ignore_round_cases = [(35, 17.5), (45, 22.5)]
        for irc in ignore_round_cases:
            if irc[0] == q_count and irc[1] == total_marks:
                return True
        return False


    batch_size, N = 200, len(L5_ids)
    for st_idx in range(0, len(L5_ids), batch_size):
        # Release connection after every batch so that input data by people isn't lost during its runtime
        async with pool.acquire() as connection:
            async with connection.transaction():
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata, sect_data FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    qdata = json.loads(L5['qdata'])
                    sect_data = json.loads(L5['sect_data'])
                    #############################################
                    '''
                    # The reason to skip this is mentioned in : test_qdata_fixes_perquestionmarking.py
                    if qdata['test_id'] == '185207':
                        continue
                    '''
                    #############################################
                    new_section_data = dict()
                    or_1 = get_orig_ordered_data(sect_data)
                    for sec in qdata['sec_details']:
                        if not len(sec['sec_questions']):
                            # This prevents exception when questions are still being uploaded and the section is entirely empty. At the same time it should preserve the existing slugs
                            new_section_data[sec['sec_id']] = sect_data[sec['sec_id']]
                            continue

                        mx_que_attempt = sec.get('mx_que_attempt')
                        cat_marking_bag_pos, last_pos  = [], get_cat_marking_data_format(sec['sec_questions'][0]['max_marks'])
                        cat_marking_bag_neg, last_neg  = [], get_cat_marking_data_format(sec['sec_questions'][0]['neg_marks'])

                        cat_marking_bag_pos.append([1, 1, last_pos])    # start_que_no, end_que_no, per_quest_mark
                        cat_marking_bag_neg.append([1, 1, last_neg])    # start_que_no, end_que_no, per_quest_mark

                        total_marks = Fraction(0)
                        for idx_que, que_db in enumerate(sec['sec_questions']):
                            if mx_que_attempt is not None:
                                if (idx_que + 1) <= mx_que_attempt:
                                    # Here we add 1 in idx_que because we check this condition with question index and that is started with zero.
                                    total_marks += dec_rational_bridge(que_db['max_marks'])
                            else:
                                total_marks += dec_rational_bridge(que_db['max_marks'])

                            if idx_que != 0:
                                # For Positive marking
                                kk1 = que_db['max_marks']
                                if get_cat_marking_data_format(kk1) == last_pos:
                                    cat_marking_bag_pos[-1][1] = idx_que+1
                                else:
                                    last_pos = get_cat_marking_data_format(kk1)
                                    cat_marking_bag_pos.append([idx_que+1, idx_que+1, last_pos])    # start_que_no, end_que_no, per_quest_mark

                                # For Negative marking
                                kk1 = que_db['neg_marks']
                                if get_cat_marking_data_format(kk1) == last_neg:
                                    cat_marking_bag_neg[-1][1] = idx_que+1
                                else:
                                    last_neg = get_cat_marking_data_format(kk1)
                                    cat_marking_bag_neg.append([idx_que+1, idx_que+1, last_neg])    # start_que_no, end_que_no, per_quest_mark

                        '''
                        The main idea behind slug is to prevent operations team from entering wrong question +ve or -ve marks while uploading questions.
                        When the L5 is created, they have to mention beforehand, about the variations that would be for a section.
                        And while entering questions, only those numbers will be acceptable on submit.

                        Slug should always be carried from old data.
                        Only if it isn't present in the old place, it should be created fresh. Otherwise if some questions aren't created, having a marking, it would make those missing in slugs.
                        '''
                        slug_pos = sect_data[sec['sec_id']].get('slug_pos', None)
                        slug_neg = sect_data[sec['sec_id']].get('slug_neg', None)
                        if slug_pos is None:
                            slug_pos = [bp[2] for bp in cat_marking_bag_pos]
                        if slug_neg is None:
                            slug_neg = [bn[2] for bn in cat_marking_bag_neg]

                        total_que_allowed_to_attempt = mx_que_attempt if mx_que_attempt is not None else len(sec['sec_questions'])
                        new_section_data[sec['sec_id']] = {
                            'max_marks': float(total_marks) if preserveSectionTotalMarkDecimal(total_que_allowed_to_attempt, float(total_marks)) else round(total_marks),
                            'q_count': len(sec['sec_questions']),
                            'dist_pos': cat_marking_bag_pos,
                            'dist_neg': cat_marking_bag_neg,
                            'slug_pos': slug_pos,
                            'slug_neg': slug_neg
                        }
                        mx_que_attempt_in_sec_node = sect_data[sec['sec_id']].get('mx_que_attempt')
                        if mx_que_attempt_in_sec_node is not None:
                            new_section_data[sec['sec_id']]['mx_que_attempt'] = mx_que_attempt_in_sec_node
                    or_2 = get_orig_ordered_data(new_section_data)
                    new_section_data = json.dumps(new_section_data)
                    if verbose and or_1 != or_2:
                        # or_1 & or_2 serves to see the visual difference between the original & new sectional data.
                        print(or_1, '\n-------------------\n', or_2, '\n===========================\n')
                    if db_commit:
                        q = "UPDATE eg_tests SET sect_data = $1 WHERE ID = $2;"
                        await connection.execute(q, new_section_data, L5['id'])

    # Update eg_cron_services_log Table
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)

    print("Progress: 100", " "*20)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main(db_commit=True, verbose=True, fix_marks_issue_due_to_dtc=True))
    else:
        loop.run_until_complete(marks_varialtions())

