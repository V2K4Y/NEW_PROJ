import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {'dsn' : "postgres://%s:%s@%s:%s/%s" % (os.getenv('DB_USER'), os.getenv('DB_PASS'), os.getenv('DB_HOST'), os.getenv('DB_PORT'), os.getenv('DB_NAME'))}

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    whitelabel_priviledge_client_id = os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')
    origin_wl_id = None
    test_id = None
    start_time = None       # Use format : '2023-06-09 00:00:00 +0530'
    end_time = None         # Use format :'2023-06-09 23:59:59 +0530'
    
    if origin_wl_id == None or test_id == None or start_time == None or end_time == None:
        print('Please provide required parameters')
        return
    
    start_time = datetime.strptime(start_time, '%Y-%m-%d %H:%M:%S %z')
    end_time = datetime.strptime(end_time, '%Y-%m-%d %H:%M:%S %z')
    
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, user_id, test_id, marks_scored, time_taken, date_submitted
            FROM eg_%s_user_report
            WHERE test_id = $1 and date_submitted BETWEEN $2 AND $3;
            ''' % origin_wl_id
        db_result_user_test_report = await connection.fetch(q, test_id, start_time, end_time)
        print("Test report data fetched!!!")

        ranker_table_data = [[_['user_id'], _['test_id'], _['id'], _['marks_scored'], _['time_taken'], _['date_submitted']] for _ in db_result_user_test_report]

        q = "SELECT origin_wl_id FROM eg_test_meta WHERE ID = $1;"
        test_owner = await connection.fetchval(q, test_id)

        q = "SELECT ID, user_name FROM eg_%s_users;" % origin_wl_id
        db_result_user_data = await connection.fetch(q)
        user_data = {_['id'] : _['user_name'] for _ in db_result_user_data}

        global_ranking_table_data = [[_['user_id'], _['test_id'], user_data[_['user_id']], _['id'], _['marks_scored'], _['time_taken'], _['date_submitted'], origin_wl_id] for _ in db_result_user_test_report]

        async with connection.transaction():
            print("Inserting ranker data into table!!!")
            q = '''
                INSERT INTO eg_%s_ranker 
                (user_id, test_id, report_id, marks_scored, time_taken, date_submitted)
                VALUES($1, $2, $3, $4, $5, $6)
                ON CONFLICT(user_id, test_id)
                DO NOTHING;
                ''' % origin_wl_id
            await connection.executemany(q, ranker_table_data)
            if test_owner == whitelabel_priviledge_client_id:
                q = '''
                    INSERT INTO eg_whitelabel_client_user_global_ranking
                    (user_id, test_id, user_name, report_id, marks_scored, time_taken, date_submitted, origin_wl_id)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    ON CONFLICT (user_id, test_id, origin_wl_id)
                    DO UPDATE  SET user_name = $3, report_id = $4, marks_scored = $5, time_taken = $6, date_submitted = $7;
                    '''
                await connection.executemany(q, global_ranking_table_data)
       
    print("User rank data updated successfully!!!")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())