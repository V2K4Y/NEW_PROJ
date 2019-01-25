from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json, csv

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    users_insight = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_28_user_report ORDER BY date_submitted;"
            reports = await connection.fetch(q)

            organized_report = dict()
            for report in reports:
                organized_report[report['user_id']] = report

            q = "SELECT * FROM eg_28_users;"
            users = await connection.fetch(q)

            for user in users:
                user_info = {
                    'Name': user['user_name'],
                    'Email': user['user_email'],
                    'Phone': user['user_phone'],
                    'College Name': None,
                    'Job Profile': None,
                    'Interested In': None,
                    'Marks Scored': organized_report[user['id']]['marks_scored'] if user['id'] in organized_report else None,
                }
                metas = ['job_profile', 'emp_type', 'clg_name']
                q = "SELECT meta_key, meta_value FROM eg_28_usermeta WHERE user_id = $1 AND meta_key = ANY($2::text[]);"
                res = await connection.fetch(q, user['id'], metas)
                for r in res:
                    if r['meta_key'] == 'job_profile':
                        user_info['Job Profile'] = r['meta_value']
                    elif r['meta_key'] == 'clg_name':
                        user_info['College Name'] = r['meta_value']
                    elif r['meta_key'] == 'emp_type':
                        user_info['Interested In'] = r['meta_value']
                users_insight.append(user_info)
    
    with open('recruitment_report.csv', 'w') as f:
        writer = csv.writer(f)
        headers = ['Name', 'Email', 'Phone', 'College Name', 'Job Profile', 'Interested In', 'Marks Scored']
        writer.writerow(headers)
        for user in users_insight:
            row = [user[h] for h in headers]
            writer.writerow(row)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())