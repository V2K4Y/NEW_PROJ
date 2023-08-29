from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json, csv
from datetime import datetime
from dateutil import tz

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


def getLocalReadabeDate(x):
    return x.astimezone(tz.gettz('Asia/Kolkata')).strftime("%d %b %Y, %I:%M:%S %p")

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    users_test_insight = []

    date = "09/Mar/2019 10:00:00 AM"        # date after which the students who signed up and gave test
    l5_id = 13358                           # test id for which report has to be extracted

    #################################################################
    date = datetime.strptime(date, "%d/%b/%Y %I:%M:%S %p")
    date = date.replace(tzinfo=tz.gettz('Asia/Kolkata'))
    #################################################################

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_28_user_report WHERE test_id=$1 AND date_submitted >= $2 ORDER BY date_submitted;"
            reports = await connection.fetch(q, l5_id, date)

            organized_report = dict()
            for report in reports:
                organized_report[report['user_id']] = report

            q = "SELECT * FROM eg_28_users WHERE date_created >= $1;"
            users = await connection.fetch(q, date)

            for user in users:
                user_info = {
                    'Name': user['user_name'],
                    'Email': user['user_email'],
                    'Phone': user['user_phone'],
                    'College Name': None,
                    'Job Profile': None,
                    'Interested In': None,
                    'Signup Date': getLocalReadabeDate(user['date_created']),
                    'Test Submitted Date':  getLocalReadabeDate(organized_report[user['id']]['date_submitted']) if user['id'] in organized_report else None,
                    'Marks Scored': organized_report[user['id']]['marks_scored'] if user['id'] in organized_report else None
                }
                metas = ['job_profile', 'emp_type', 'clg_name']
                q = "SELECT meta_key, meta_value FROM eg_28_usermeta WHERE user_id = $1 AND meta_key = ANY($2::text[]);"
                res = await connection.fetch(q, user['id'], metas)
                data = dict()
                for r in res:
                    data[r['meta_key']] = r['meta_value']
                user_info['Job Profile'] = data.get('job_profile')
                user_info['College Name'] = data.get('clg_name')
                user_info['Interested In'] =  data.get('emp_type')
                users_test_insight.append(user_info)

    with open('recruitment_report.csv', 'w') as f:
        writer = csv.writer(f)
        headers = ['Name', 'Email', 'Phone', 'College Name', 'Job Profile', 'Interested In', 'Signup Date', 'Test Submitted Date', 'Marks Scored']
        writer.writerow(headers)
        for user in users_test_insight:
            row = [user[h] for h in headers]
            writer.writerow(row)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())