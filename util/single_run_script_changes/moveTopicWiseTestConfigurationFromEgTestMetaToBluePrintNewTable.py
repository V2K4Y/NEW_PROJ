import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT L4.parent_id AS l3_id, ETM.ID AS l5_id, L5.test_name, ETM.topic_wise_created_test_configuration, ETM.origin_source AS user_id
            FROM eg_test_meta AS ETM 
            INNER JOIN eg_tests AS L5 ON L5.ID = ETM.ID   
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id   
            WHERE ETM.topic_wise_created_test_configuration IS NOT NULL
            ORDER BY L4.parent_id, ETM.ID;
            '''
        db_result_data = await connection.fetch(q)

    data_list_to_insert_into_table = list()

    for row in db_result_data:
        topic_wise_created_test_configuration = escape.json_decode(row['topic_wise_created_test_configuration'])

        duration = topic_wise_created_test_configuration['duration']
        lang_supported =  topic_wise_created_test_configuration['lang_supported']
        sec_timing = topic_wise_created_test_configuration.get('sec_timing', False)

        sections = topic_wise_created_test_configuration['sections']
        for sec_index in sections:
            selected_l2_ids, selected_l3_ids, selected_l4_ids = list(), list(), list()
            selected_source_exams = sections[sec_index].get('selected_source_exams')
            print(sections[sec_index].keys())
            if selected_source_exams is not None:
                print(selected_source_exams)
                for l2_id in selected_source_exams:
                    if not selected_source_exams[l2_id]:
                        selected_l2_ids.append(l2_id)
                    else:
                        for l3_id in selected_source_exams[l2_id]:
                            if not selected_source_exams[l2_id][l3_id]:
                                selected_l3_ids.append(l3_id)
                            else:
                                selected_l4_ids.extend(selected_source_exams[l2_id][l3_id])
                sections[sec_index].pop('selected_source_exams')

            sections[sec_index]['selected_l2_ids'] = selected_l2_ids
            sections[sec_index]['selected_l3_ids'] = selected_l3_ids
            sections[sec_index]['selected_l4_ids'] = selected_l4_ids

        data_list_to_insert_into_table.append(
            [row['l3_id'], row['test_name'], duration, escape.json_encode(lang_supported), sec_timing, escape.json_encode(sections), int(row['user_id']), True]
        )
       

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_topic_wise_test_configuration_blue_print (l3_id, blueprint_name, duration, lang_supported, sec_timing_enabled, section_configuration, user_id, auto_created)
                    VALUES($1, $2, $3, $4, $5, $6, $7, $8);
                '''
            await connection.executemany(q, data_list_to_insert_into_table)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())