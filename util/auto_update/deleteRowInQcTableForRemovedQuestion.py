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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    wl_clients = ["1", "2"]
    for wl_client in wl_clients:
        async with pool.acquire() as connection:
            q = "SELECT DISTINCT(test_id) FROM eg_%s_question_quality_check_tracking;" % wl_client
            test_ids = await connection.fetch(q)

        batch_size = 1000
        for idx in range(0, len(test_ids), batch_size):
            current_batch = test_ids[idx : idx + batch_size]
            async with pool.acquire() as connection:
                # Fetch test Data
                q = '''
                    SELECT ET.ID AS id, ET.qdata, ARRAY_AGG((EQQCT.sec_id, EQQCT.q_id)) AS q_sec_ids
                    FROM eg_tests AS ET
                    INNER JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = ET.ID
                    WHERE ET.ID = ANY($1::INT[])
                    GROUP BY ET.ID;
                    ''' % wl_client
                data = await connection.fetch(q, current_batch)

            delete_q_ids = []
            for _ in data:
                qdata = json.loads(_['qdata'])
                # Append question list elements in all_q_ids_in_qdata to get all question list
                sec_data_dict = {_['sec_id']: [q_id['qid'] for q_id in _['sec_questions']] for _ in qdata['sec_details']}
                for q_sec_id in _['q_sec_ids']:
                    if (q_sec_id[0] in sec_data_dict) and (q_sec_id[1] not in sec_data_dict[q_sec_id[0]]) : delete_q_ids.append([_['id'], q_sec_id[0], q_sec_id[1]])
            # Delete rows where q_id is not present in qdata
            if delete_q_ids:
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        q = "DELETE FROM eg_%s_question_quality_check_tracking WHERE test_id = $1 AND sec_id = $2 AND q_id = $3;" % wl_client
                        await connection.executemany(q, delete_q_ids)
                print(">>>>>>>>>>>>>>>>>>>>>>>>>>>>  %s ids deleted" % len(delete_q_ids))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())