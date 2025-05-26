'''
This part does the manual marking fixes, as discussed with Mansi & Shreya on 02 Nov, and is shown below.
It has to be run after test_qdata_fixes_perquestionmarking.py has been run.

    # TASK 1
    /tests/61/clerical-exams
        IBPS Mains:
            1. Quantitative Aptitude            +ve 1   &   -ve 0.25
            2. Reasoning                        +ve 1.2 &   -ve 0.3
            3. English Language                 +ve 1   &   -ve 0.25
            4. General and Financial Awareness  +ve 1   &   -ve 0.25

    # TASK 2
    tests/60/ibps-rrb-exams
        IBPS - RRB Officer: All test of 250 marks-
            1.English Language      +ve 1   & -ve 0.25
            2.General Awareness     +ve 1   & -ve 0.25
            3.Computer Knowledge    +ve 0.5 & -ve 0.125

    # TASK 3
        tests/63/po-mt-exams
            SBI Mains:
            IBPS Mains:
                1. Reasoning & Computer Aptitude        +ve 1.33 & -ve 0.33
                2. Data Analysis & Interpretation       +ve 1.71 & -ve 0.43
                3. English Language                     +ve 1.14 & -ve 0.29
                4. General/Economy/Banking Awareness    +ve 1    & -ve 0.25

    # TASK 4
    tests/64/specialist-officer
        Mock Prelims (Agr...):  All tests in section English Langauge  +ve 0.50 & -ve 0.125

    # TASK 5
    Sectional Test Negative marking
    In L2: Clerical, Chapter Wise, PO/MT Exams
        -ve 0.25

    Note:
        The rest of the code also expects 2 additional keys "slug_pos" & "slug_neg",
        which is enriched by "autoUpdateSectData.py"

'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, sys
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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            async def getL5ByL3Name(name, L2_id):
                q = "SELECT * FROM eg_sections WHERE section_name=$1 AND exam_id=$2 AND level=3;"
                L3 = await connection.fetch(q, name, L2_id)
                if len(L3) != 1:
                    print('ERROR: Non single L3')
                    sys.exit()
                L3 = L3[0]
                q = "SELECT ID, qdata, sect_data FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_sections WHERE parent_id=$1 AND level=4);"
                L5s = await connection.fetch(q, L3['id'])
                return L5s
            ################

            async def updateL5ByMarkingScheme(L2_id, L3_name, MARKING_SCHEME, SECTION_NAME_LANG_CODE, match_count=None):
                total_section_matches_needed = len(MARKING_SCHEME.keys())
                if match_count is not None:
                    total_section_matches_needed = match_count
                L5s = await getL5ByL3Name(L3_name, L2_id)
                for L5 in L5s:
                    sec_name_match_count = 0
                    qdata = json.loads(L5['qdata'])
                    sect_data = json.loads(L5['sect_data'])
                    for idx_sec, sec in enumerate(qdata['sec_details']):
                        sec_name = sec['sec_name'][SECTION_NAME_LANG_CODE]
                        if MARKING_SCHEME.get(sec_name, None) is None:
                            continue
                        sec_name_match_count += 1
                        sect_data[sec['sec_id']]['slug_pos'] = [MARKING_SCHEME[sec_name][0]]
                        sect_data[sec['sec_id']]['slug_neg'] = [MARKING_SCHEME[sec_name][1]]
                        sect_data[sec['sec_id']]['dist_pos'][0][2] = MARKING_SCHEME[sec_name][0]
                        sect_data[sec['sec_id']]['dist_neg'][0][2] = MARKING_SCHEME[sec_name][1]
                        sect_data[sec['sec_id']]['max_marks'] = MARKING_SCHEME[sec_name][0] * sect_data[sec['sec_id']]['q_count']
                        for idx_que, que_db in enumerate(sec['sec_questions']):
                            que_db['max_marks'] = MARKING_SCHEME[sec_name][0]
                            que_db['neg_marks'] = MARKING_SCHEME[sec_name][1]
                    if sec_name_match_count != total_section_matches_needed:
                        print('Inconsistent section match: TASK 2')
                        print(' >> L5_id:', L5['id'])
                        print(' >> sec_name_match_count:', sec_name_match_count)
                        sys.exit()
                    if db_commit:
                        qdata = json.dumps(qdata)
                        sect_data = json.dumps(sect_data)
                        q = "UPDATE eg_tests SET qdata=$1, sect_data=$2 WHERE ID=$3;"
                        await connection.execute(q, qdata, sect_data, L5['id'])

            if False:
                '''
                Task 1
                /tests/318/nimcet-nit
                    NIMCET (NIT):
                        1. Mathematics                                       +ve 12  &   -ve 3
                        2. Analytical Ability and Logical Reasoning          +ve 6   &   -ve 1.5
                        3. Computer Awareness                                +ve 6   &   -ve 1.5
                        4. General English                                   +ve 4   &   -ve 1
                '''
                MARKING_SCHEME = {
                    'Mathematics' : [12, 3],
                    'Analytical Ability and Logical Reasoning' : [6, 1.5],
                    'Computer Awareness' : [6, 1.5],
                    'General English' : [4, 1]
                }
                name = 'Mock Tests'
                # SECTION_NAME_LANG_CODE used to define the above section name language code
                SECTION_NAME_LANG_CODE = '1'
                print('## TASK 1:', name)
                await updateL5ByMarkingScheme(318, name, MARKING_SCHEME, SECTION_NAME_LANG_CODE)

            if False:
                ################
                '''
                # TASK 2
                tests/60/ibps-rrb-exams
                    IBPS - RRB Officer: All test of 250 marks-
                        1.English Language      +ve 1   & -ve 0.25
                        2.General Awareness     +ve 1   & -ve 0.25
                        3.Computer Knowledge    +ve 0.5 & -ve 0.125
                '''
                MARKING_SCHEME = {
                    'English Language': [1, 0.25],
                    'General Awareness': [1, 0.25],
                    'Computer Knowledge': [0.5, 0.125]
                }
                name = 'IBPS - RRB Office...'
                # SECTION_NAME_LANG_CODE used to define the above section name language code
                SECTION_NAME_LANG_CODE = '1'
                print('## TASK 2:', name)
                await updateL5ByMarkingScheme(60, name, MARKING_SCHEME, SECTION_NAME_LANG_CODE)
                ################

            if False:
                ################
                '''
                # TASK 3
                    tests/63/po-mt-exams
                        SBI Mains:
                        IBPS Mains:
                            1. Reasoning & Computer Aptitude        +ve 1.33 & -ve 0.33
                            2. Data Analysis & Interpretation       +ve 1.71 & -ve 0.43
                            3. English Language                     +ve 1.14 & -ve 0.29
                            4. General/Economy/Banking Awareness    +ve 1    & -ve 0.25
                '''
                # Actually some names are same but differ in '&' or 'and'
                MARKING_SCHEME = {
                    'Reasoning & Computer Aptitude': [1.33, 0.33],
                    'Reasoning and Computer Aptitude': [1.33, 0.33],
                    'Data Analysis & Interpretation': [1.71, 0.43],
                    'Data Analysis and Interpretation': [1.71, 0.43],
                    'English Language': [1.14, 0.29],
                    'General/Economy/Banking Awareness': [1, 0.25]
                }
                name1 = 'IBPS (Mains)'
                name2 = 'SBI (Mains)'
                # SECTION_NAME_LANG_CODE used to define the above section name language code
                SECTION_NAME_LANG_CODE = '1'
                print('## TASK 3:', name1, '|', name2)
                # Not going by exact key count, as some names are same differing in '&', 'and'
                await updateL5ByMarkingScheme(63, name1, MARKING_SCHEME, SECTION_NAME_LANG_CODE, 4)
                await updateL5ByMarkingScheme(63, name2, MARKING_SCHEME, SECTION_NAME_LANG_CODE, 4)
                ################

            if False:
                ################
                '''
                # TASK 4
                tests/64/specialist-officer
                    Mock Prelims (Agr...):  All tests in section English Langauge  +ve 0.50 & -ve 0.125
                '''
                MARKING_SCHEME = {
                    'English Language': [0.50, 0.125]
                }
                name = 'Mock Prelims (Agr...'
                # SECTION_NAME_LANG_CODE used to define the above section name language code
                SECTION_NAME_LANG_CODE = '1'
                print('## TASK 4:', name)
                L5s = await getL5ByL3Name(name, 64)
                await updateL5ByMarkingScheme(64, name, MARKING_SCHEME, SECTION_NAME_LANG_CODE)
                ################

            if False:
                ################
                '''
                # TASK 5
                Sectional Test Negative marking
                In L2: Clerical, Chapter Wise, PO/MT Exams
                    -ve 0.25
                '''
                COMM_NEG_MARKS = 0.25
                L3_NON_SECTIONAL_EXAMS = ['SBI (Prelims)', 'SBI (Mains)', 'IBPS (Prelims)', 'IBPS (Mains)']
                L1_id = 59         # This corresponds to Bank PO / Clerical
                L2_names = ['Clerical Exams', 'Chapter Wise', 'PO/MT Exams']
                print('## TASK 5:', L2_names)
                # Get L2 id from L2_names and L1 parent ID
                q = "SELECT ID, exam_name FROM eg_exams WHERE exam_name = ANY($1::text[]) AND parent_id=$2 AND level=2;"
                L2_ids = await connection.fetch(q, L2_names, L1_id)
                if len(L2_ids) != len(L2_names):
                    print('ERROR: Non single L2')
                    sys.exit()
                for L2 in L2_ids:
                    print(' >> {0} {1}'.format(L2['id'], L2['exam_name']))
                    q = "SELECT ID, section_name FROM eg_sections WHERE exam_id = $1 AND section_name != ALL($2::text[]) AND level=3;"
                    L3_ids = await connection.fetch(q,  L2['id'], L3_NON_SECTIONAL_EXAMS)
                    for L3 in L3_ids:
                        print('\t|', L3['section_name'])
                    L3_ids = [L3['id'] for L3 in L3_ids]
                    # Get L5 from L3 ids
                    q = "SELECT ID, test_name, qdata FROM eg_tests WHERE section_id IN (SELECT ID FROM eg_sections WHERE level=4 AND parent_id = ANY($1::int[]));"
                    L5s = await connection.fetch(q, L3_ids)
                    for L5 in L5s:
                        qdata = json.loads(L5['qdata'])
                        if len(qdata['sec_details']) != 1:
                            print('ERROR: Multi sections in non-sectional tests')
                            print(' >>', L5['id'])
                            sys.exit()
                        for idx_sec, sec in enumerate(qdata['sec_details']):
                            for idx_que, que_db in enumerate(sec['sec_questions']):
                                que_db['neg_marks'] = COMM_NEG_MARKS
                        if db_commit:
                            qdata = json.dumps(qdata)
                            q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                            await connection.execute(q, qdata, L5['id'])
                    ################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))