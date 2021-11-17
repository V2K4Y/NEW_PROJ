import sys
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
import csv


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


async def checkL2IdWithDb(file_path):
    L2_id_and_name_mapping = dict()

    with open(file_path) as csv_file:
        csv_reader = csv.reader(csv_file, delimiter=',')
        next(csv_reader, None)

        for row in csv_reader:
            L2_id_and_name_mapping[int((row[0]).split('/')[-2])] = [row[1], row[2]]

    L2_ids = list(L2_id_and_name_mapping.keys())

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], max_size=1, min_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, exam_name
            FROM eg_exams
            WHERE eg_exams.ID = ANY($1::INT[])
            ORDER BY ID ASC;
            '''
        db_result_exam_details = await connection.fetch(q, L2_ids)

    if len(db_result_exam_details) != len(L2_ids):
        return [False, ">> Aborting the process!\n>> Some L2 IDs in the CSV file were not found in the Database."]

    L2_id_and_newname_mapping = []
    for row in db_result_exam_details:
        if row['exam_name'] != L2_id_and_name_mapping[row['id']][0].strip():
            return [False, '>> Aborting the process! L2_ID = %d.\nCSV file, Name field: "%s" does not match with DB record, Name field: "%s"' % (row['id'], L2_id_and_name_mapping[row['id']][0].strip(), row['exam_name'])]
        L2_id_and_newname_mapping.append([row['id'], L2_id_and_name_mapping[row['id']][1]])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_exams
                SET exam_name = $2
                WHERE ID = $1;
                '''
            await connection.executemany(q, L2_id_and_newname_mapping)
    return [True, L2_id_and_newname_mapping]


async def main():
    if len(sys.argv) == 1:
        print(">> Missing required parameter (CSV file path)")
        return

    file_path = sys.argv[1]

    result = await checkL2IdWithDb(file_path)
    
    if result[0]:
        print(">> Renaming L2 using CSV file is successful")
        print("Following records were updated in the database:")
        for record in result[1]:
            print(record)
    else:
        print(result[1])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())