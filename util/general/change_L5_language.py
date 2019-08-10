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


async def main(db_commit):
    # Conversion allowed for test existing in only 1 language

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
    loop.run_until_complete(main(db_commit=False))