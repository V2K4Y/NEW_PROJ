'''
This utlity was used to move eg_tests architecture from language unaware DS,
to a language aware DS. This is to be carried in 2 phases. 1st phase will allow for immediate release.
2nd phase will be targeted later. This script tackles the 1st phase.
It's algorithm is extensively documented below. Its amazing to see how much these scripts can do.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
import json, sys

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


LANG_MAP = {
    'eng': '1',
    'hin': '2',
    'eng_hin': '3'
}


async def basic_checks_before_update(pool, MERGE_L5_IDS_ENG_HINDI):
    '''
    Following checks are done, before executing main.
        1. Ensure that there are no unidentified keys in sec_question. Because all keys should either fall into language sensitive or not.
        2. Ensure that the section name & section order are same for the english & hindi versions of "MERGE_L5_IDS_ENG_HINDI"
    '''

    mieh = []
    for i in MERGE_L5_IDS_ENG_HINDI:
        mieh.append(i[0])
        mieh.append(i[1])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Check 1
            q = "SELECT ID FROM eg_tests;"
            L5_ids = await connection.fetch(q)
            batch_size, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Running key check:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    qdata = json.loads(L5['qdata'])
                    for sec in qdata['sec_details']:
                        for que_db in sec['sec_questions']:
                            for key in que_db.keys():
                                if key not in ['qid', 'fid', 'max_marks', 'neg_marks', 'fname', 'q_string', 'q_option']:
                                    print('>> ERROR: Unknown key -', key)
                                    sys.exit()
            print('>> CHECK PASSED: All qdata keys known')

            # Check 2
            q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::int[]) ORDER BY ID;"
            L5_map = {i['id']:i for i in await connection.fetch(q, mieh)}
            for pair in MERGE_L5_IDS_ENG_HINDI:
                eng_qdata = json.loads(L5_map[pair[0]]['qdata'])
                hin_qdata = json.loads(L5_map[pair[1]]['qdata'])
                # Merge english & hindi into english
                for idx_sec, eng_sec in enumerate(eng_qdata['sec_details']):
                    eng_sec_id, eng_sec_name = eng_sec['sec_id'], eng_sec['sec_name']
                    hin_sec_id, hin_sec_name = hin_qdata['sec_details'][idx_sec]['sec_id'], hin_qdata['sec_details'][idx_sec]['sec_name']
                    if eng_sec_name != hin_sec_name:
                        print('>> ERROR: sec_name, id mismatch -', (eng_sec_id, eng_sec_name), (hin_sec_id, hin_sec_name))
                        sys.exit()
            print('>> CHECK PASSED: sec_name, order\n')


async def update(pool, PURE_BILINGUAL_CASES, PURE_HINDI_L5_IDS, MERGE_L5_IDS_ENG_HINDI):
    '''
    This has 2 tasks:
        A. Merge 2 tests currently existing as different languages into 1, with language tag
        B. Update "qdata" & "answer" DS with language tags
    '''

    mieh = []
    for i in MERGE_L5_IDS_ENG_HINDI:
        mieh.append(i[0])
        mieh.append(i[1])

    def update_que_db_with_lang_code(que_db, lang_code):
        def key_remove_update(key):
            # Remove the exiting key
            key_value = que_db.pop(key)
            # Update in the language dictionary
            que_db['que'][lang_code][key] = key_value

        '''
        Following parameters are language independant:
            > qid
            > fid
            > max_marks
            > neg_marks
        Remaining parameters will be wrapped inside their language code:
            > fname
            > q_string
            > q_option
        '''
        # Add the language code
        que_db['que'] = {lang_code: dict()}
        # Update for fname
        if que_db.get('fname'):
            key_remove_update('fname')
        # Update for q_string
        key_remove_update('q_string')
        # Update for q_option
        key_remove_update('q_option')


    def merge_multi_lingual_que_db(eng_que_db, hin_que_db):
        hin_lang_code = LANG_MAP['hin']
        eng_lang_code = LANG_MAP['eng']

        def key_remove_update(key):
            hin_key_value = hin_que_db.pop(key)
            eng_key_value = eng_que_db.pop(key)
            # Update new keys in english
            eng_que_db['que'][hin_lang_code][key] = hin_key_value
            eng_que_db['que'][eng_lang_code][key] = eng_key_value

        # Add the language code
        eng_que_db['que'] = {hin_lang_code: dict(), eng_lang_code: dict()}

        # Update for fname
        if eng_que_db.get('fname'):
            key_remove_update('fname')
        # Update for q_string
        key_remove_update('q_string')
        # Update for q_option
        key_remove_update('q_option')

    async with pool.acquire() as connection:
        async with connection.transaction():
            '''
            This comprises of following steps:

                1. Create the column "lang_supported" in "eg_test_meta"

                2. Create the column "default_language" in "eg_user_report"

                3. For non-merger data
                    3.1: Get non-merger L5 IDS
                    3.2: Identify language code
                    3.3: Wrap sec_name in language code
                    3.4: Wrap q_data in language code
                    3.5: Wrap answer in language code
                    3.6: Ensure net answer is equal to original
                    3.7: Update database: eg_tests
                    3.8: Update database: eg_test_meta
                    3.9: Update database: eg_user_report (for reports that were submitted earlier)

                4. For merger data (all the english & hindi contet will be merged into english):
                    4.1 : Get merger L5 IDS in pairs for eng & hindi
                    4.2 : Merge & Wrap sec_name in language code
                    4.3 : Add section id in answer array
                    4.4 : Merge & Wrap q_data in language code
                    4.5 : Merge & Wrap answer in language code
                    4.6 : Ensure net answer is equal to original
                    4.7 : Update database for english: eg_tests
                    4.8 : Update database: eg_test_meta
                    4.9 : Delete hindi eg_tests & eg_test_meta
                    4.10: Update database: eg_user_report for english couterpart papers

                5. SET "NOT NULL" contraint on the 2 newly created columns and fill the default language column for already submitted tests
            '''
            #############################################################################################
            # STEP 1
            q = "ALTER TABLE eg_test_meta ADD COLUMN lang_supported VARCHAR(45);"
            await connection.execute(q)

            # STEP 2
            q = "ALTER TABLE eg_user_report ADD COLUMN default_language VARCHAR(5);"
            await connection.execute(q)

            # STEP 3: Non-merger data
            q = "SELECT ID FROM eg_tests WHERE ID != ALL($1::int[]) ORDER BY ID;"
            L5_ids = await connection.fetch(q, mieh)
            batch_size, N = 500, len(L5_ids)
            for st_idx in range(0, len(L5_ids), batch_size):
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                # STEP 3.1: Get non-merger L5 IDS
                q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])

                for L5 in L5s:
                    # STEP 3.2: Identify language code
                    if L5['id'] in PURE_BILINGUAL_CASES:
                        lang_code = LANG_MAP['eng_hin']
                    elif L5['id'] in PURE_HINDI_L5_IDS:
                        lang_code = LANG_MAP['hin']
                    else:
                        lang_code = LANG_MAP['eng']
                    qdata = json.loads(L5['qdata'])
                    answer = json.loads(L5['answer'])

                    for sec in qdata['sec_details']:
                        # STEP 3.3:  Wrap sec_name in language code
                        '''
                        Following parameters are language independant:
                            > sec_id
                            > sec_questions
                        Remaining parameters will be wrapped inside their language code:
                            > sec_name
                        '''
                        sec_name = sec.pop('sec_name')
                        sec['sec_name'] = {lang_code: sec_name}

                        # STEP 3.4: Wrap q_data in language code
                        for que_db in sec['sec_questions']:
                            update_que_db_with_lang_code(que_db, lang_code)

                    # STEP 3.5: Wrap answer in language code
                    total_answers_orig = 0
                    new_answer = dict()
                    for sec_id in answer.keys():
                        new_answer[sec_id] = dict()
                        for que_id, ans_ds in answer[sec_id].items():
                            new_answer[sec_id][que_id] = {lang_code: ans_ds}
                            total_answers_orig += 1
                    
                    # STEP 3.6: Ensure net answer is equal to original
                    total_answers_new = 0
                    for sect_wrapper in new_answer.values():
                        for lang_wrapper in sect_wrapper.values():
                            total_answers_new += len(lang_wrapper.keys())
                    if total_answers_orig != total_answers_new:
                        print('>> ERROR: Answers mismatch -', total_answers_orig, total_answers_new)
                        sys.exit()

                    # STEP 3.7: Update database: eg_tests
                    qdata = json.dumps(qdata)
                    new_answer = json.dumps(new_answer)
                    q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                    await connection.execute(q, qdata, new_answer, L5['id'])

                    # STEP 3.8: Update database: eg_test_meta
                    lang_supported = json.dumps([lang_code])
                    q = "UPDATE eg_test_meta SET lang_supported=$1 WHERE ID=$2;"
                    await connection.execute(q, lang_supported, L5['id'])

                    # STEP 3.9: Update database: eg_user_report
                    q = "UPDATE eg_user_report SET default_language=$1 WHERE test_id=$2;"
                    await connection.execute(q, lang_code, L5['id'])
            #############################################################################################
            
            #############################################################################################
            # Merger cases
            # STEP 4.1: Get merger L5 IDS in pairs for eng & hindi
            q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::int[]) ORDER BY ID;"
            L5_map = {i['id']:i for i in await connection.fetch(q, mieh)}
            for pair in MERGE_L5_IDS_ENG_HINDI:
                eng_qdata = json.loads(L5_map[pair[0]]['qdata'])
                eng_answer = json.loads(L5_map[pair[0]]['answer'])

                hin_qdata = json.loads(L5_map[pair[1]]['qdata'])
                hin_answer = json.loads(L5_map[pair[1]]['answer'])

                eng_new_answer = dict()
                total_answers_orig = 0

                for idx_eng_sec, eng_sec in enumerate(eng_qdata['sec_details']):
                    # STEP 4.2: Merge & Wrap sec_name in language code
                    eng_sec_name = eng_sec['sec_name']
                    hin_sec_name = hin_qdata['sec_details'][idx_eng_sec]['sec_name']
                    eng_sec['sec_name'] = {LANG_MAP['eng']: eng_sec_name, LANG_MAP['hin']: hin_sec_name}
                    eng_sec_id = eng_sec['sec_id']
                    hin_sec_id = hin_qdata['sec_details'][idx_eng_sec]['sec_id']

                    # STEP 4.3: Add section id in answer array
                    eng_new_answer[eng_sec['sec_id']] = dict()

                    for idx_eng_que, eng_que_db in enumerate(eng_sec['sec_questions']):
                        # STEP 4.4: Merge & Wrap q_data in language code
                        hin_que_db = hin_qdata['sec_details'][idx_eng_sec]['sec_questions'][idx_eng_que]
                        merge_multi_lingual_que_db(eng_que_db, hin_que_db)

                        # STEP 4.5: Merge & Wrap answer in language code
                        eng_new_answer[eng_sec_id][eng_que_db['qid']] = dict()
                        eng_new_answer[eng_sec_id][eng_que_db['qid']][LANG_MAP['eng']] = eng_answer[eng_sec_id][eng_que_db['qid']]
                        eng_new_answer[eng_sec_id][eng_que_db['qid']][LANG_MAP['hin']] = hin_answer[hin_sec_id][hin_que_db['qid']]

                        total_answers_orig += 2

                total_answers_new = 0
                # STEP 4.6: Ensure net answer is equal to original
                for sect_wrapper in eng_new_answer.values():
                    for lang_wrapper in sect_wrapper.values():
                        total_answers_new += len(lang_wrapper.keys())

                if total_answers_orig != total_answers_new:
                    print('>> ERROR: Answers mismatch -', total_answers_orig, total_answers_new, pair)
                    with open('a.dat', 'w', encoding='utf-8') as f:
                        f.write(json.dumps(eng_new_answer) + '\n\n')
                    sys.exit()

                # STEP 4.7: Update database for english: eg_tests
                eng_qdata = json.dumps(eng_qdata)
                eng_new_answer = json.dumps(eng_new_answer)
                q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                await connection.execute(q, eng_qdata, eng_new_answer, pair[0])

                # STEP 4.8: Update database: eg_test_meta
                lang_supported = json.dumps([LANG_MAP['eng'], LANG_MAP['hin']])
                q = "UPDATE eg_test_meta SET lang_supported=$1 WHERE ID=$2;"
                await connection.execute(q, lang_supported, pair[0])

                # STEP 4.9: Delete hindi eg_tests & eg_test_meta
                q = "DELETE FROM eg_ranker WHERE test_id=$1;"
                await connection.fetch(q, pair[1])
                q = "DELETE FROM eg_user_report WHERE test_id=$1;"
                await connection.fetch(q, pair[1])
                q = "DELETE FROM eg_test_session WHERE test_id=$1;"
                await connection.fetch(q, pair[1])
                q = "DELETE FROM eg_test_meta WHERE ID=$1;"
                await connection.fetch(q, pair[1])
                q = "DELETE FROM eg_tests WHERE ID=$1;"
                await connection.fetch(q, pair[1])

                # STEP 4.10: Update database: eg_user_report for english couterpart papers
                q = "UPDATE eg_user_report SET default_language=$1 WHERE test_id=$2;"
                await connection.execute(q, LANG_MAP['eng'], pair[0])
            #############################################################################################

            # STEP 5
            q = "ALTER TABLE eg_test_meta ALTER COLUMN lang_supported SET NOT NULL;"
            await connection.execute(q)
            q = "ALTER TABLE eg_user_report ALTER COLUMN default_language SET NOT NULL;"
            await connection.execute(q)

    print('\n>> Answer net count check passed')


async def main(PURE_BILINGUAL_CASES, PURE_HINDI_L5_IDS, MERGE_L5_IDS_ENG_HINDI):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    await basic_checks_before_update(pool, MERGE_L5_IDS_ENG_HINDI)
    await update(pool, PURE_BILINGUAL_CASES, PURE_HINDI_L5_IDS, MERGE_L5_IDS_ENG_HINDI)


if __name__ == '__main__':
    PURE_BILINGUAL_CASES = [10511, 10537, 10538, 10539, 10540, 10559, 10561, 10562, 10563, 10564, 10569, 10424, 10425, 10426, 10431, 10440, 10446, 10468, 10471, 10480, 10481]
    PURE_HINDI_L5_IDS = [10474, 10475, 10487, 10570, 10571, 10581, 10582, 10583, 10584, 10585, 10435, 10438, 10445, 10452, 10453, 10419, 10420, 10421, 10423]
    MERGE_L5_IDS_ENG_HINDI = [[10456, 10461], [10467, 10470], [10482, 10483], [10513, 10532], [10568, 10488], [10573, 10575], [10574, 10576], [10577, 10578], [10579, 10580]]   # [eng_version, hindi_version]

    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main(PURE_BILINGUAL_CASES, PURE_HINDI_L5_IDS, MERGE_L5_IDS_ENG_HINDI))