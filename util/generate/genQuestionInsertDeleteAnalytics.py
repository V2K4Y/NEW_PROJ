from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz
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


def getFileName(start, end):
    start = start.astimezone(tz.gettz('Asia/Kolkata')).strftime("%d %b (%H:%M)")
    end = end.astimezone(tz.gettz('Asia/Kolkata')).strftime("%d %b (%H:%M)")
    return "%s ~ %s.csv" % (start, end)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    DATE_FROM = "11/Feb/2019 09:30:00 AM"
    DATE_TO   = "11/Feb/2019 09:30:00 PM"

    DATE_FROM = datetime.strptime(DATE_FROM, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('Asia/Kolkata')).astimezone(tz.gettz('UTC'))
    DATE_TO = datetime.strptime(DATE_TO, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('Asia/Kolkata')).astimezone(tz.gettz('UTC'))
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT U.ID as user_id, U.user_name, ET.test_name, QIA.editing, QIA.date_created
                FROM eg_1_question_input_analytics AS QIA
                INNER JOIN eg_1_users AS U ON U.ID = QIA.user_id
                INNER JOIN eg_tests AS ET ON ET.ID = QIA.test_id
                WHERE QIA.date_created BETWEEN $1 AND $2
                ORDER BY QIA.date_created;
                '''
            res = await connection.fetch(q, DATE_FROM, DATE_TO)

    USER_INSIGHT = dict()
    for ins in res:
        uid = ins['user_id']
        if uid not in USER_INSIGHT:
            USER_INSIGHT[uid] = {
                'name': ins['user_name'].title(),
                'test_names': set(),
                'edited': 0,
                'inserted': 0
                }
        USER_INSIGHT[uid]['test_names'].add(ins['test_name'])
        if ins['editing']:
            USER_INSIGHT[uid]['edited'] += 1
        else:
            USER_INSIGHT[uid]['inserted'] += 1

    # Sort by username
    USER_INSIGHT_REFORMED = []
    for uid, node in USER_INSIGHT.items():
        test_names = ', '.join(sorted(list(node['test_names'])))
        USER_INSIGHT_REFORMED.append([node['name'], test_names, node['edited'], node['inserted']])
    USER_INSIGHT_REFORMED.sort(key=lambda x: x[0])

    fname = getFileName(DATE_FROM, DATE_TO)
    with open(fname, 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['name', 'test_names', 'edited', 'inserted'])
        writer.writerows(USER_INSIGHT_REFORMED)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())