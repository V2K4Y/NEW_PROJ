import os
from dotenv import load_dotenv
import asyncpg, asyncio
import json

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

    print('Fetching test_ids')
    async with pool.acquire() as connection:
        q = "SELECT DISTINCT(dest_l5_id) FROM eg_dtc_question_origin_source;"
        test_ids = await connection.fetch(q)

    print('Deleting rows')
    batch_size = 100
    for idx in range(0, len(test_ids), batch_size):
        current_batch = test_ids[idx : idx + batch_size]
        async with pool.acquire() as connection:
            # Fetch test Data
            q = '''
                SELECT ET.ID AS id, ET.qdata, ARRAY_AGG((EDQOS.dest_sec_id, EDQOS.dest_q_id)) AS q_sec_ids
                FROM eg_tests AS ET
                INNER JOIN eg_dtc_question_origin_source AS EDQOS ON EDQOS.dest_l5_id = ET.ID
                WHERE ET.ID = ANY($1::INT[])
                GROUP BY ET.ID;
                '''
            db_result_l5_data = await connection.fetch(q, current_batch)

        delete_q_ids = list()
        for l5_data in db_result_l5_data:
            qdata = json.loads(l5_data['qdata'])
            # Append question list elements in all_q_ids_in_qdata to get all question list
            sec_data_dict = {_['sec_id']: [q_id['qid'] for q_id in _['sec_questions']] for _ in qdata['sec_details']}
            for q_sec_id in l5_data['q_sec_ids']:
                if (q_sec_id[0] in sec_data_dict) and (q_sec_id[1] not in sec_data_dict[q_sec_id[0]]):
                    delete_q_ids.append([l5_data['id'], q_sec_id[0], q_sec_id[1]])
        # Delete rows where q_id is not present in qdata
        if delete_q_ids:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = $1 AND dest_sec_id = $2 AND dest_q_id = $3;"
                    await connection.executemany(q, delete_q_ids)
            print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>  %s ids deleted" % len(delete_q_ids))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
