'''
The idea of this utility is to change the language of test papaer from a given single language to another.
Currently it was required because some papers were imported and their language couldn't be changed at time of import.

It updates the language keys in "qdata", "answers" and "lang_supported" columns
'''

from dotenv import load_dotenv
import os, json
import asyncpg, asyncio

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def duplicateLanguage(db_commit):
    '''
    Idea of this function is to duplicate a given L5 "l5_ids" having from only 1 language "curr_lang_code",
    into into a test of languages: [curr_lang_code, new_lang_code] 
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    l5_ids = []
    curr_lang_code = "1"
    new_lang_code = "2"

    origin_wl_id = 1
    current_user = str(1)
    final_test_lang_supported = json.dumps([curr_lang_code, new_lang_code])

    async with pool.acquire() as connection:
        q = '''
            SELECT ET.test_name, ET.qdata, ET.answer, ET.sect_data, ET.duration, ET.section_id
            FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE ET.ID = ANY($1::int[]) AND ETM.lang_supported = $2 AND origin_wl_id=$3;
            '''
        response = await connection.fetch(q, l5_ids, json.dumps([curr_lang_code]), origin_wl_id)

    if not response or len(response) != len(l5_ids):
        raise Exception("L5 not found")

    for l5_test in response:
        qdata = json.loads(l5_test['qdata'])
        answers = json.loads(l5_test['answer'])

        for sec_node in qdata['sec_details']:
            # Duplicate section name
            sec_node['sec_name'][new_lang_code] = sec_node['sec_name'][curr_lang_code]
            # Duplicate question level data
            for que_node in sec_node['sec_questions']:
                # Duplicate question
                existing_que = que_node['que'][curr_lang_code]
                que_node['que'][new_lang_code] = existing_que
                # Duplicate answer
                existing_ans = answers[sec_node['sec_id']][que_node['qid']][curr_lang_code]
                answers[sec_node['sec_id']][que_node['qid']][new_lang_code] = existing_ans

        qdata = json.dumps(qdata)
        answers = json.dumps(answers)

        if db_commit:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    # Create new test
                    q = '''
                        INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id)
                        VALUES($1, $2, $3, $4, $5, $6) RETURNING ID;
                        '''
                    new_l5_id = await connection.fetchval(q, l5_test['test_name'], qdata, answers, l5_test['sect_data'], l5_test['duration'], l5_test['section_id'])

                    # Create test_meta
                    q = '''
                        INSERT INTO eg_test_meta(ID, visible, origin_source, lang_supported, origin_wl_id)
                        VALUES($1, $2, $3, $4, $5)
                        '''
                    await connection.execute(q, new_l5_id, False, current_user, final_test_lang_supported, origin_wl_id)


async def main(db_commit):
    '''
    Idea of this function is to change the language of the test from "curr_lang_code" to "target_lang_code"
    '''

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    l5_id = None
    curr_lang_code = "1"
    target_lang_code = "2"

    async with pool.acquire() as connection:
        q = '''
            SELECT qdata, answer
            FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE ET.ID = $1 AND ETM.lang_supported = $2;
            '''
        response = await connection.fetchrow(q, l5_id, json.dumps([curr_lang_code]))
    if not response:
        raise Exception("L5 not found")

    qdata = json.loads(response['qdata'])
    answers = json.loads(response['answer'])

    for sec_node in qdata['sec_details']:
        # Update section name
        curr_name = sec_node['sec_name'].pop(curr_lang_code)
        sec_node['sec_name'][target_lang_code] = curr_name

        # Update questions and answers
        for que_node in sec_node['sec_questions']:
            # Question
            que = que_node['que'].pop(curr_lang_code)
            que_node['que'][target_lang_code] = que
            # Answer
            ans = answers[sec_node['sec_id']][que_node['qid']].pop(curr_lang_code)
            answers[sec_node['sec_id']][que_node['qid']][target_lang_code] = ans

    # Update database
    qdata = json.dumps(qdata)
    answers = json.dumps(answers)
    lang_supported = json.dumps([target_lang_code])

    if db_commit:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET qdata=$1, answer=$2 WHERE ID=$3;"
                await connection.execute(q, qdata, answers, l5_id)

                q = "UPDATE eg_test_meta SET lang_supported=$1 WHERE ID=$2;"
                await connection.execute(q, lang_supported, l5_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(duplicateLanguage(db_commit=True))