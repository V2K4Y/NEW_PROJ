import os
from dotenv import load_dotenv
import asyncpg
import asyncio
from tornado import escape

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

    # Get all question details to be updated
    async with pool.acquire() as connection:
        # Fetch all question signatures and last_updated data of L2 ID: 1536
        q = '''
            SELECT EGQTM.que_signature, EGQTM.last_updated
            FROM eg_global_question_tag_mapping AS EGQTM
            INNER JOIN eg_tests AS L5 ON L5.ID = EGQTM.l5_id
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            WHERE L4.exam_id = 1536;
            '''
        db_result_questions_sign_and_date = await connection.fetch(q)

    # Update dates of questions in batches
    total_questions = len(db_result_questions_sign_and_date)
    batch_size, batch_number, total_questions_processed = 50, 0, 0

    for batch_start_index in range(0, total_questions, batch_size):
        # Create the current batch list[list]
        cur_batch_questions = [
            [
                record['last_updated'],
                record['que_signature']
            ] for record in db_result_questions_sign_and_date[batch_start_index: batch_start_index + batch_size]
        ]

        # Update the questions processed so far
        total_questions_processed += len(cur_batch_questions)

        print('Updating: %s/%s' % (total_questions_processed, total_questions))

        # Update the dates if they have the same question signature
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping SET last_updated = $1
                    WHERE que_signature = $2;
                    '''
                await connection.executemany(q, cur_batch_questions)

        # Update batch number
        batch_number += 1

        with open('all_questions_updated_to_have_the_correct_date.json', 'a', encoding='utf-8') as f:
            f.write(escape.json_encode(str(batch_number) + ':' + str(cur_batch_questions)))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
