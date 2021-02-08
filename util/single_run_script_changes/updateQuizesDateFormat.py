import os
from dotenv import load_dotenv
import asyncpg, asyncio
import re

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

day_endings = {
    1: 'st',
    2: 'nd',
    3: 'rd',
    21: 'st',
    22: 'nd',
    23: 'rd',
    31: 'st'
}

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = '''
            SELECT id AS quiz_id, quiz_name as quiz_name
            FROM eg_quizes;
            '''
        quiz_data = await connection.fetch(q)

        updated_quiz_date = list()
        for quiz_name_with_date in quiz_data:
            extract_date_from_quiz = re.search(r'(\d+(?:/| )\w+(?:/| )\d+)', quiz_name_with_date['quiz_name'])
            # If Quiz date is Already In updated format 'extract_date_from_quiz' will give a NoneType
            # If it is in previous format then only it will be converted in updated format
            if extract_date_from_quiz:
                extracted_day = re.split(r'(?:/| )', extract_date_from_quiz.group())
                extracted_day[0] += day_endings.get(int(extracted_day[0]), 'th')     #if days is not 1,2,3,21,22,23,31 it will by default add "th" at the end of day value
                extracted_day = " ".join(extracted_day)
                updated_quiz_date.append([quiz_name_with_date['quiz_name'].replace(extract_date_from_quiz.group(), extracted_day), quiz_name_with_date['quiz_id']])

        if not updated_quiz_date:
            print(">> Quiz Date Format is already updated")
        else:
            print(">> Updating  Quiz name with update date format")
            async with connection.transaction():
                q = '''
                    UPDATE eg_quizes SET quiz_name = $1
                    WHERE id = $2;
                    '''
                await connection.executemany(q, updated_quiz_date)
            print(">> Updated")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())