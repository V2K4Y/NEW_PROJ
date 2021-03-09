import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def insertQuestionTagGetID(tag_name, connection):
    q = '''
        SELECT ID
        FROM eg_global_question_tags
        WHERE tag_name = $1
        '''
    topic_id = await connection.fetchval(q, tag_name)

    if topic_id is None:
        q = '''
            INSERT INTO eg_global_question_tags (tag_name, date_created, user_id)
            VALUES($1, $2, $3)
            RETURNING ID;
            '''
        topic_id = await connection.fetchval(q, tag_name, datetime.now(), 1)
    return topic_id

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_tests;"
        test_ids = await connection.fetch(q)

    batch_size = 500
    for rt_idx in range(0, len(test_ids), batch_size):
        print("Progress %:", round(rt_idx*100/len(test_ids), 2), end='\r')
        curr_batch_test_ids = [x['id'] for x in test_ids[rt_idx : rt_idx + batch_size]]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT ID, qdata
                    FROM eg_tests
                    WHERE ID = ANY($1::INT[]);
                    '''
                test_data = await connection.fetch(q, curr_batch_test_ids)

                question_tagging_ds = list()
                for data in test_data:
                    l5_id = data['id']
                    qdata = escape.json_decode(data['qdata'])
                    for section in qdata['sec_details']:
                        sec_id = section['sec_id']
                        section_topics = section.get('sec_topic')
                        if isinstance(section_topics, dict):
                            for que_node in section['sec_questions']:
                                if 'qt_id' in que_node:
                                    que_topic_id = await insertQuestionTagGetID(section_topics[que_node['qt_id']], connection)
                                    q_id = que_node['qid']
                                    if 'qd_id' in que_node:
                                        difficulty_level = int(que_node['qd_id'])
                                    else:
                                        difficulty_level = None
                                    language_id_list = list(que_node['que'].keys())
                                    for lang_id in language_id_list:
                                        question_tagging_ds.append([l5_id, sec_id, q_id, que_topic_id, int(lang_id), difficulty_level])

                if question_tagging_ds:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_global_question_tag_mapping(l5_id, sec_id, q_id, que_topic_id, lang_id, difficulty_level)
                            VALUES ($1, $2, $3, $4, $5, $6);
                            '''
                        await connection.executemany(q, question_tagging_ds)

    print('>>>>> Data Updated!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
