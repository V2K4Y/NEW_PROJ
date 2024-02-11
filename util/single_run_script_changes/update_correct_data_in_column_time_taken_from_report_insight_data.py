import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {'dsn' : "postgres://%s:%s@%s:%s/%s" % (os.getenv('DB_USER'), os.getenv('DB_PASS'), os.getenv('DB_HOST'), os.getenv('DB_PORT'), os.getenv('DB_NAME'))}

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        # Get all clients id
        wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
    
        for wlc in wl_clients:
            batch_size, offset_count = 1000, 0
            condition = True
            # Create a batch of 1000 to update incorrect time_taken data
            while condition:
                q = '''
                    SELECT UR.ID, UR.report_insight, UR.time_taken, ET.duration
                    FROM eg_%s_user_report AS UR
                    INNER JOIN eg_tests AS ET ON ET.ID = UR.test_id
                    ORDER BY ID
                    limit $1 offset $2;
                    ''' % wlc['id']
                db_test_report_data = await connection.fetch(q, batch_size, offset_count)

                # Break while loop if no data available for the offset.
                if not db_test_report_data:
                    condition = False
                    continue

                incorrect_time_taken_list = []
                for test_report in db_test_report_data:
                    total_test_time = 0
                    insight = escape.json_decode(test_report['report_insight'])
                    for sec_data in insight.values():
                        if sec_data.get('user_input'):
                            for ques_data in sec_data['user_input'].values():
                                if ques_data and ques_data[4] != 1:        # If taken time for a question is 1, we consider it as a 0 to prevent for skipped question
                                    total_test_time += ques_data[4]
                    if int(test_report['duration']) >= total_test_time > test_report['time_taken'] > 0:
                        incorrect_time_taken_list.append((total_test_time, test_report['id']))

                if incorrect_time_taken_list:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_%s_user_report
                            SET time_taken = $1
                            WHERE ID = $2;
                            ''' % wlc['id']
                        await connection.executemany(q, incorrect_time_taken_list)

                offset_count += batch_size
                print('Overall incorrect overall time taken update for the client %s with offset range %s - %s' % (wlc['id'], offset_count - batch_size + 1, offset_count))
                

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())