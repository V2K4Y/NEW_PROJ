import os
from dotenv import load_dotenv
import asyncpg, asyncio
from uuid import uuid4
from datetime import datetime
from dateutil import tz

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
    # list of clients which have already creator mode active but key is not inserted.
    clients_domian = ['ekagratapathshala.co.in', 'finefityoga.com', 'portal.araqsa.com', 'www.prodigytech.in', 'cadcoursesinbangalore.com', 'pranavayoga.online', 'sharebazarshastra.com', 'skillkrafterz.anshinfotech.org', 'literatureworld.online', 'jyotihydroponics.com', 'moohdrah.com', 'iiofc.org', 'astroanswer.org', 'deepakbadade.com','unitytraders.co.in']
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT ID
            FROM eg_whitelabel_clients
            WHERE domain = ANY($1::TEXT[]);
            '''
        db_result_client_ids = await connection.fetch(q, clients_domian)
        clients_with_key_value = [(client_id['id'], 'ft_active_creator_mode', "1") for client_id in db_result_client_ids]
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) 
                VALUES ($1, $2, $3);
                '''
            await connection.executemany(q, clients_with_key_value)

    print(">>> Clients key for activate creator mode inserted successfully.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
