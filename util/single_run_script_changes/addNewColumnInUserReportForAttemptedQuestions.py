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


async def main():
    """
    Add attempted_questions column in all user_report tables and update it's value.
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_user_report
                    ADD COLUMN attempted_questions INTEGER DEFAULT 0;
                    ''' % wlc['id']
                await connection.execute(q)
                print(">> Added column for attemted question for: %s") %wlc['domain']

    for wlc in wl_clients:

        async with pool.acquire() as connection:
            q = 'SELECT ID, domain from eg_%s_user_report WHERE ID=ANY($1::INT[]);' % wlc['id']
            report_ids = await connection.fetch(q)
            batch_size = 20
            for rt_idx in range(0, len(report_ids), batch_size):
                update_data = list()
                print("Progress %:", round(rt_idx*100/len(report_ids), 2), end='\r')
                curr_batch_report_ids = [x['id'] for x in report_ids[rt_idx : rt_idx + batch_size]]

                q = 'SELECT ID, report_insight FROM eg_%s_user_report WHERE ID=ANY($1::INT[]);' % wlc['id']
                user_reports = await connection.fetch(q, curr_batch_report_ids)

                if len(user_reports) != 0:
                    for report in user_reports:
                        attempted_questions = 0
                        report_id = report['id']
                        report_insight = json.loads(report['report_insight'])

                        for key, value in report_insight.items():
                            user_data = report_insight[key]

                            if len(user_data) != 0:
                                section_questions_attempted = user_data['correct'] + user_data['wrong']
                                attempted_questions += section_questions_attempted

                        update_data.append([report_id, attempted_questions])

                    async with pool.acquire() as connection:
                        async with connection.transaction():
                        #Update the collected data
                            q = '''
                                UPDATE eg_%s_user_report AS A
                                SET attempted_questions=B.attempted_questions
                                FROM (VALUES ($1::INT, $2::INT)) AS B (ID, attempted_questions)
                                WHERE B.ID=A.ID;
                                ''' % wlc['id']
                            await connection.executemany(q, update_data)

                    print(">> Data Updated for: %s") % wlc['domain']

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
