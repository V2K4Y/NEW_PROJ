import os
from dotenv import load_dotenv
import asyncpg
import asyncio
import csv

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
            SELECT ARRAY_AGG(ARRAY[EGQTM.l5_id::VARCHAR, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id::VARCHAR, EGQT.tag_name]) AS duplicates
            FROM eg_global_question_tag_mapping as EGQTM
            INNER JOIN eg_global_question_tags AS EGQT ON EGQT.ID = EGQTM.que_topic_id
            GROUP BY EGQTM.que_signature
            HAVING COUNT(DISTINCT EGQTM.que_topic_id) > 1;
            '''
        duplicate_questions_under_differnet_tags = await connection.fetch(q)

        with open('duplicates_under_differnt_tags.csv', 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(('Link to Question', 'Tag Name'))

        for row_index, row in enumerate(duplicate_questions_under_differnet_tags):
            print('-->> Writing data for batch:', row_index + 1, '/', len(duplicate_questions_under_differnet_tags))
            csv_data = []
            for question_path in row['duplicates']:
                csv_data.append(('https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s&lang_id=%s' % (question_path[0], question_path[1], question_path[2], question_path[3]), question_path[4]))
            csv_data.append(('', ''))

            with open('duplicates_under_differnt_tags.csv', 'a') as f:
                writer = csv.writer(f, lineterminator='\n')
                writer.writerows(csv_data)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
