from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
import json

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

'''
Old events = [
    {
        'event_code': '1001',
        'event_name': 'Signup',
        'allowed_shortcodes': ['user_name', 'curr_date'],
        'description': 'Mail to be sent at user signup'
    },
    {
        'event_code': '1002',
        'event_name': 'Package Purchase',
        'allowed_shortcodes': ['user_name', 'package_name', 'package_validity', 'purchase_date', 'orginal_amount', 'final_amount', 'txnid'],
        'description': 'Mail to be sent when user buys a package'
    }
]
'''

async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    
    #############################################################################
    event = {
        'event_code': '',
        'event_name': '',
        'allowed_shortcodes': [],
        'description': ''
    }
    #############################################################################

    async with pool.acquire() as connection:
        async with connection.transaction():
            event['allowed_shortcodes'] = json.dumps(event['allowed_shortcodes'])
            if db_commit:
                print('>> here')
                q = "INSERT INTO eg_notification_events(event_code, event_name, allowed_shortcodes, description) VALUES($1, $2, $3, $4);"
                await connection.execute(q, event['event_code'], event['event_name'], event['allowed_shortcodes'], event['description'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))