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
    Add visited_questions column in all user_report tables and update it's value.
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                if wlc['id'] == 160:
                    q = '''
                        ALTER TABLE eg_%s_user_report
                        ADD COLUMN visited_questions INTEGER DEFAULT 0;
                        ''' % wlc['id']
                    await connection.execute(q)
                    print(">> Added column for visited questions for:", wlc['domain'])

    for wlc in wl_clients:
        if wlc['id'] == 160:
            async with pool.acquire() as connection:
                q = 'SELECT ID FROM eg_%s_user_report;' % wlc['id']
                report_ids = await connection.fetch(q)
                batch_size = 100
                for rt_idx in range(0, len(report_ids), batch_size):
                    update_data = list()
                    print("Progress %:", round(rt_idx*100/len(report_ids), 2), end='\r')
                    curr_batch_report_ids = [x['id'] for x in report_ids[rt_idx : rt_idx + batch_size]]

                    q = 'SELECT ID, report_insight FROM eg_%s_user_report WHERE ID=ANY($1::INT[]);' % wlc['id']
                    user_reports = await connection.fetch(q, curr_batch_report_ids)

                    if len(user_reports) != 0:
                        for report in user_reports:
                            visited_questions = 0
                            report_insight = json.loads(report['report_insight'])

                            for section_id, section_details in report_insight.items():

                                if len(section_details) != 0:
                                    section_questions_visited = len(section_details['user_input'])
                                    visited_questions += section_questions_visited

                            update_data.append([visited_questions, report['id']])

                        async with connection.transaction():
                            #Update the collected data
                            q = 'UPDATE eg_%s_user_report SET visited_questions=$1 WHERE ID=$2;' % wlc['id']
                            await connection.executemany(q, update_data)

                    print(">> Data Updated for:", wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
