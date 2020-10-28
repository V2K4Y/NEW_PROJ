import os, sys
from dotenv import load_dotenv
import asyncpg, asyncio

from detect_duplictes import detectWithinSameLevelByStringMethod

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def checkQuestionDuplication(l3_id, l5_id, level, client_id):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = '''
            SELECT L5.ID
            FROM eg_tests AS L5
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            INNER JOIN eg_%s_section_subscription LL3 ON LL3.ID = L3.ID
            WHERE L3.ID = $1
            ''' % client_id
        res = await connection.fetch(q, l3_id)

        l5_ids = [_['id'] for _ in res]
        csv_data, _, __ = await detectWithinSameLevelByStringMethod(connection, client_id, level, l5_ids)

    for csv_row in csv_data:
        if csv_row[0]:                                    # Check for filled row
            if str(l5_id) in csv_row[6]:
                return 1                               # If l5 id is found in csv row then return true
    return 0


if __name__ == "__main__":
    l3_id = int(sys.argv[1])
    l5_id = sys.argv[2]
    level = int(sys.argv[3])
    client_id = int(sys.argv[4])
    loop = asyncio.get_event_loop()
    out = loop.run_until_complete(checkQuestionDuplication(l3_id, l5_id, level, client_id))
    print(out)