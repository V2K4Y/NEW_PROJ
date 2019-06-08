'''
This utillity is fixes the various font anomalies automatically, based on the patterns suggested by contet team.
The pattern is present in the variable "key_to_remove".

Also to analyze the nature of presence in question
    > question
    > option
    > answer explanation
there is a function "showL5PresenceDetails()", that shows the location of font issue in detail.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json, glob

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


lang_codes_details = {"1": {"lang_code": "ENG", "fullname": "English"}, "2": {"lang_code": "HIN", "fullname": "\u0939\u093f\u0928\u094d\u0926\u0940"}, "3": {"lang_code": "BIL", "fullname": "Bi-Lingual"}}


async def showL5PresenceDetails(connection, L5_id, key_to_remove, qdata, answer):
    q = '''
        SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2, L3.section_name AS L3, L4.section_name AS L4, L5.test_name AS L5
        FROM eg_tests AS L5
        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
        INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
        WHERE L5.ID = $1;
        '''
    res = await connection.fetchrow(q, L5_id)
    print('{0} --> {1} --> {2} --> {3} --> {4} --> {5}'.format(res['l0'], res['l1'], res['l2'], res['l3'], res['l4'], res['l5']))

    qdata = json.loads(qdata)
    answer = json.loads(answer)

    def details(display_flags, sec, lang_key, idx_que):
        # Function to display details ones
        if not display_flags[0]:
            print('  >> Section:', list(sec['sec_name'].values())[0])
            display_flags[0] = True
        if not display_flags[1]: 
            print('     | Que no: %s (%s)' % (idx_que+1, lang_codes_details[lang_key]['lang_code']))
            display_flags[1] = True

    display_flags = [False, False]
    for sec in qdata['sec_details']:
        display_flags[0] = False
        for idx_que, que in enumerate(sec['sec_questions']):
            for lang_key, data in que['que'].items():
                display_flags[1] = False
                if key_to_remove in data['q_string']:
                    details(display_flags, sec, lang_key, idx_que)
                    print('         | Present in: Question')
                for idx_opt, opt in enumerate(data['q_option']):
                    if key_to_remove in opt:
                        details(display_flags, sec, lang_key, idx_que)
                        print('         | Present in: Option', idx_opt+1)
                if key_to_remove in answer[sec['sec_id']][que['qid']][lang_key][1]:
                    details(display_flags, sec, lang_key, idx_que)
                    print('         | Present in: Explanation')
    print()


def check_key(key_to_remove, data, iid):
    if key_to_remove in data:
        print('  >> Occurs:', iid)
    else:
        print('  >> Absent:', iid)


async def main(db_commit=False, show_intermediate_output=True, show_L5_presence_details=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    #########################################################################
    key_to_remove = r'font-family: Arial, Verdana, Helvetica;'
    key_to_remove = r'font-size: 0.875rem;'
    #########################################################################

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID FROM eg_tests ORDER BY ID;"
            L5_ids = [i['id'] for i in await connection.fetch(q)]

    #########################################################################
    # Fix the questions in database     (issue of trumbowyg editor)
    batch_size, N = 200, len(L5_ids)
    for st_idx in range(0, len(L5_ids), batch_size):
        # Release connection after every batch so that input data by people isn't lost during its runtime
        async with pool.acquire() as connection:
            async with connection.transaction():
                print("Progress:", round(st_idx/N*100, 2), end='\r')
                q = "SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::int[]);"
                L5s = await connection.fetch(q, L5_ids[st_idx : st_idx + batch_size])
                for L5 in L5s:
                    # 1. Load
                    qdata = L5['qdata']
                    answer = L5['answer']
                    # 2. Clean
                    qdata_cleaned = qdata.replace(key_to_remove, '')
                    answer_cleaned = answer.replace(key_to_remove, '')
                    # 3. Verify JSON
                    json.loads(qdata_cleaned)
                    json.loads(answer_cleaned)
                    # 4. Show intermediate details
                    if qdata != qdata_cleaned and show_intermediate_output:
                        # For "qdata"
                        print("QDATA", " "*20)
                        check_key(key_to_remove, qdata, L5['id'])
                        check_key(key_to_remove, qdata_cleaned, L5['id'])
                    if answer != answer_cleaned and show_intermediate_output:
                        # For "answer"
                        print("ANSWERS", " "*20)
                        check_key(key_to_remove, answer, L5['id'])
                        check_key(key_to_remove, answer_cleaned, L5['id'])
                    if (qdata != qdata_cleaned or answer != answer_cleaned):
                        # 5. Show presence details
                        if show_L5_presence_details:
                            await showL5PresenceDetails(connection, L5['id'], key_to_remove, qdata, answer)
                        # 6. Update database
                        if db_commit:
                            q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                            await connection.execute(q, qdata_cleaned, answer_cleaned, L5['id'])

    #########################################################################
    # Fix the L2 single pages   (issue of trumbowyg editor)
    l2_single_base_path = "%s/%s" % ('../..', getenv('L2_SINGLE_PAGE_DESCRIPTION_PATH'))
    l2_single_json_files = glob.glob('%s/*/*.json' % l2_single_base_path)
    for json_file in l2_single_json_files:
        with open(json_file, 'r', encoding='utf-8') as f:
            data = f.read()
        cleaned_data = data.replace(key_to_remove, '')
        if cleaned_data != data:
            with open(json_file, 'w', encoding='utf-8') as f:
                f.write(cleaned_data)
            print("Fixed file :", json_file)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))