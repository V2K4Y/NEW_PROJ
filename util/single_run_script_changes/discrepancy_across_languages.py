import os
import csv
import asyncpg
import asyncio
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT ARRAY_AGG(ARRAY[l5_id::TEXT, sec_id, q_id]) AS location_data, que_signature
            FROM eg_global_question_tag_mapping
            WHERE lang_id = 1
                AND (l5_id, sec_id, q_id) IN (
                    SELECT l5_id, sec_id, q_id
                    FROM eg_global_question_tag_mapping
                    GROUP BY l5_id, sec_id, q_id
                    HAVING COUNT(lang_id) > 1
                ) 
            GROUP BY que_signature;
            '''
        db_result_same_questions_in_english = await connection.fetch(q)

    # Write the header row of the file
    with open('descrepancy_across_languages.csv', 'w', newline='\n') as csv_file:
        csv_writer = csv.writer(csv_file)
        csv_writer.writerow(('Test ID', 'Section ID', 'Qeustion ID', 'Freshdesk Link'))

    for index_group_of_same_questions, group_of_same_questions in enumerate(db_result_same_questions_in_english):
        inconsistent_duplicates, test_unique_q_sign_in_group = [], set()
        print('=> Going via group of duplicate questions: ', index_group_of_same_questions + 1, '/', len(db_result_same_questions_in_english))
        async with pool.acquire() as connection:
            for l5_id, sec_id, q_id in group_of_same_questions['location_data']:
                q = '''
                    SELECT que_signature
                    FROM eg_global_question_tag_mapping
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = 2;
                    '''
                q_sign_hindi_version = await connection.fetchval(q, int(l5_id), sec_id, q_id)
                test_unique_q_sign_in_group.add(q_sign_hindi_version)
        if len(test_unique_q_sign_in_group) > 1:
            for l5_id, sec_id, q_id in group_of_same_questions['location_data']:
                inconsistent_duplicates.append((l5_id, sec_id, q_id, 'https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s&lang_id=2' % (l5_id, sec_id, q_id)))
            inconsistent_duplicates.append((''))

        # Write the freshdesk links
        with open('descrepancy_across_languages.csv', 'a', newline='\n') as csv_file:
            csv_writer = csv.writer(csv_file)
            csv_writer.writerows(inconsistent_duplicates)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
