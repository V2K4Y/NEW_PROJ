'''
The idea of this utility is to change the language of test papaer from a given single language to another.
Currently it was required because some papers were imported and their language couldn't be changed at time of import.

It updates the language keys in "qdata", "answers", "sol_passage" and "lang_supported" columns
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


async def getTestData(pool, l5_ids):
    async with pool.acquire() as connection:
        q = '''
            SELECT ET.ID, ET.test_name, ET.qdata, ET.answer, ET.sol_passage, ET.sect_data, ET.duration, ET.section_id, ETM.lang_supported, ETM.origin_wl_id
            FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE ET.ID = ANY($1::int[]);
            '''
        return await connection.fetch(q, l5_ids)


async def updateTestData(connection, qdata, answers, sol_passage, lang_supported, l5_id, origin_wl_id):
        q = "UPDATE eg_tests SET qdata = $1, answer = $2, sol_passage = $3 WHERE ID = $4;"
        await connection.execute(q, qdata, answers, sol_passage, l5_id)
        q = "UPDATE eg_test_meta SET lang_supported = $1 WHERE ID = $2;"
        await connection.execute(q, lang_supported, l5_id)
        q = "UPDATE eg_%s_question_quality_check_tracking SET force_recheck = TRUE WHERE test_id = $1;" % origin_wl_id
        await connection.execute(q, l5_id)

async def deleteQpQcAndTagMappingData(connection, l5_id, lang_code, origin_wl_id):
        q = "DELETE FROM eg_%s_question_quality_check_tracking WHERE test_id = $1 AND lang_code = $2;" % origin_wl_id
        await connection.execute(q, l5_id, lang_code)
        q = "DELETE FROM eg_%s_question_question_pass_tracking WHERE test_id = $1 AND lang_code = $2;" % origin_wl_id
        await connection.execute(q, l5_id, lang_code)
        q = "DELETE FROM eg_global_question_tag_mapping WHERE l5_id = $1 AND lang_id = $2;"
        await connection.execute(q, l5_id, int(lang_code))


async def addLanguageCodeInL5s(db_commit):
    '''
    Idea of this function is to duplicate a given L5 "l5_ids" having from only 1 language "source_lang_code",
    into into a test of languages: [source_lang_code, target_lang_code] 
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    l5_ids = []

    source_lang_code = "1"
    target_lang_code = "2"

    db_result_test_data = await getTestData(pool, l5_ids)

    if not db_result_test_data:
        raise Exception("L5 not found")

    for l5_test in db_result_test_data:
        l5_id = l5_test['id']
        origin_wl_id = l5_test['origin_wl_id']

        lang_supported = json.loads(l5_test['lang_supported'])
        if target_lang_code in lang_supported:
            print('Already language supported in l5_id:', l5_id)
            continue

        print('Adding new language in l5_id:', l5_id)
        lang_supported.append(target_lang_code)

        qdata = json.loads(l5_test['qdata'])
        answers = json.loads(l5_test['answer'])

        sol_passage = dict()
        if l5_test['sol_passage']:
            sol_passage = json.loads(l5_test['sol_passage'])
            # Duplicate solution passage level data
            for sec_id in sol_passage:
                for s_pid in sol_passage[sec_id]:
                    sol_passage[sec_id][s_pid][target_lang_code] = sol_passage[sec_id][s_pid][source_lang_code]

        for sec_node in qdata['sec_details']:
            # Duplicate section name
            sec_node['sec_name'][target_lang_code] = sec_node['sec_name'][source_lang_code]

            # Duplicate passage level data
            if 'passages' in sec_node:
                for pid in sec_node['passages']:
                    sec_node['passages'][pid][target_lang_code] = sec_node['passages'][pid][source_lang_code]

            # Duplicate question level data
            for que_node in sec_node['sec_questions']:
                # Duplicate question
                existing_que = que_node['que'][source_lang_code]
                que_node['que'][target_lang_code] = existing_que
                # Duplicate answer
                existing_ans = answers[sec_node['sec_id']][que_node['qid']][source_lang_code]
                answers[sec_node['sec_id']][que_node['qid']][target_lang_code] = existing_ans

        qdata = json.dumps(qdata)
        answers = json.dumps(answers)
        lang_supported = list(set(lang_supported))
        lang_supported.sort()
        lang_supported = json.dumps(lang_supported)
        sol_passage = json.dumps(sol_passage) if sol_passage else None

        if db_commit:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    await updateTestData(connection, qdata, answers, sol_passage, lang_supported, l5_id, origin_wl_id)

async def changeOrDeleteLanguageCodeInL5s(db_commit, action_code):
    '''
    This function is responsible for two types of tasks:
        1. Change the language of the test from "source_lang_code" to "target_lang_code"
        2. Delete the language from the test and language code will be stored in source_lang_code
    The values of action_code should be defined as:
        1. To delete the language : 1
        2. To change the language : 2
    '''

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    l5_ids = []

    source_lang_code = "1"
    target_lang_code = "2"

    db_result_test_data = await getTestData(pool, l5_ids)

    if not db_result_test_data:
        raise Exception("L5 not found")

    for l5_test in db_result_test_data:
        l5_id = l5_test['id']
        origin_wl_id = l5_test['origin_wl_id']

        lang_supported = json.loads(l5_test['lang_supported'])
        if source_lang_code not in lang_supported:
            print('Language not supported in l5_id:', l5_id)
            continue

        if action_code == 2:
            if target_lang_code in lang_supported:
                print('Already language supported in l5_id:', l5_id)
                continue

        print('Changing language in l5_id:', l5_id)
        lang_supported.remove(source_lang_code)
        if action_code == 2:
            lang_supported.append(target_lang_code)

        qdata = json.loads(l5_test['qdata'])
        answers = json.loads(l5_test['answer'])

        sol_passage = dict()
        if l5_test['sol_passage']:
            sol_passage = json.loads(l5_test['sol_passage'])
            # Update solution passage level data
            for sec_id in sol_passage:
                for s_pid in sol_passage[sec_id]:
                    curr_sol_passage_node = sol_passage[sec_id][s_pid].pop(
                        source_lang_code)
                    if action_code == 2:
                        sol_passage[sec_id][s_pid][target_lang_code] = curr_sol_passage_node

        for sec_node in qdata['sec_details']:
            # Update section name
            curr_name = sec_node['sec_name'].pop(source_lang_code)
            if action_code == 2:
                sec_node['sec_name'][target_lang_code] = curr_name

            # Update passages
            if 'passages' in sec_node:
                for pid in sec_node['passages']:
                    curr_passage_node = sec_node['passages'][pid].pop(
                        source_lang_code)
                    if action_code == 2:
                        sec_node['passages'][pid][target_lang_code] = curr_passage_node

            # Update questions and answers
            for que_node in sec_node['sec_questions']:
                # Question
                que = que_node['que'].pop(source_lang_code)
                if action_code == 2:
                    que_node['que'][target_lang_code] = que
                # Answer
                ans = answers[sec_node['sec_id']
                              ][que_node['qid']].pop(source_lang_code)
                if action_code == 2:
                    answers[sec_node['sec_id']][que_node['qid']
                                                ][target_lang_code] = ans

        # Update database
        qdata = json.dumps(qdata)
        answers = json.dumps(answers)
        lang_supported = json.dumps(list(set(lang_supported)))
        sol_passage = json.dumps(sol_passage) if sol_passage else None

        if db_commit:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    await updateTestData(connection, qdata, answers, sol_passage, lang_supported, l5_id, origin_wl_id)
                    await deleteQpQcAndTagMappingData(connection, l5_id, source_lang_code, origin_wl_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(addLanguageCodeInL5s(db_commit=True))