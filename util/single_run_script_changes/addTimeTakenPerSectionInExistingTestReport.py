import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = 'SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;'
        wl_clients = await connection.fetch(q)
    print(">> Aggregated data of wl_clients")

    for wlc in wl_clients:
        print(">> Update report for: %s" % wlc['domain'])
        async with pool.acquire() as connection:
            q = 'SELECT ID FROM eg_%s_user_report ORDER BY ID;' % wlc['id']
            report_ids = await connection.fetch(q)
        
        batch_size = 20
        for rt_idx in range(0, len(report_ids), batch_size):
            updated_data = list()
            curr_batch_report_ids = [x['id'] for x in report_ids[rt_idx : rt_idx + batch_size]]
            async with pool.acquire() as connection:
                q = 'SELECT ID, report_insight, time_taken::INTEGER, default_language FROM eg_%s_user_report WHERE ID=ANY($1::INT[]);' % wlc['id']
                user_reports = await connection.fetch(q, curr_batch_report_ids)
            
            for report in user_reports:
                report_id = report['id']
                report_insight = json.loads(report['report_insight'])
                report_time_taken = report['time_taken']
                report_default_language = report['default_language']
                # Calculating average time per attempted question where question timing is missing
                total_attempted_question_count = sum(list(map(lambda x: (x[1]['correct'] + x[1]['wrong']), report_insight.items())))
                if total_attempted_question_count > 0:
                    avg_time_taken_per_question_for_not_available_question_time = report_time_taken // total_attempted_question_count
                else:
                    avg_time_taken_per_question_for_not_available_question_time = 0
                    
                for sec_id, sec_data in report_insight.items():
                    if sec_data.get('time_taken') is not None:
                        continue
                    
                    time_taken = 0
                    if len(sec_data['user_input']) > 0:
                        '''
                        language of the submitted question & question time per question are missing in user_input in old reports.
                        So, we are inserting the default language as question submitted language and average time per question as question time.
                        '''
                        for qid, qmeta in sec_data['user_input'].items():
                            if len(qmeta) < 4:      # If length of qmeta is less than 4 then language & question time are missing
                                qmeta.extend([report_default_language, avg_time_taken_per_question_for_not_available_question_time])
                            elif len(qmeta) < 5:    # If length of qmeta is less than 5 & greter than 4 then only question time is missing
                                qmeta.append(avg_time_taken_per_question_for_not_available_question_time)
                            time_taken += qmeta[4]
                    
                    sec_data['time_taken'] = time_taken
                    updated_report_insight_encoded = json.dumps(report_insight)
                    updated_data.append([report_id, updated_report_insight_encoded])
            
            # Update the report data
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_%s_user_report AS A
                        SET report_insight=B.report_insight
                        FROM (VALUES ($1::INTEGER, $2)) AS B (ID, report_insight)
                        WHERE B.ID=A.ID;
                        ''' % wlc['id']
                    await connection.executemany(q, updated_data)
            
            print("  |  Report Updated: %s/%s" % ((rt_idx + len(curr_batch_report_ids)), len(report_ids)), end='\r')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=True))