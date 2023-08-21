import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime
from tornado.web import escape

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    events_dict = {
        1 : "Updated Email",
        2 : "Updated Phone no.",
        3 : "Updated Password",
        4 : "Updated Both Email_id and Phone no.",
        5 : "Updated Access Level"
    } 
    async with pool.acquire() as connection:
        q = "SELECT * FROM eg_tracking_edit_user_details;"
        db_result_user_edit_tracking_data = await connection.fetch(q)

        user_edit_tracking_data_list = [[_['origin_wl_id'], _['user_id'], 5, _['user_id_updated'], escape.json_encode({'action' : events_dict[_["update_type"]]}), _["date_created"]] for _ in db_result_user_edit_tracking_data]

        async with connection.transaction():
            q = "INSERT INTO eg_generic_event_tracking(origin_wl_id, user_id, event_code, event_id, event_meta, date_created) VALUES($1, $2, $3, $4, $5, $6);"
            await connection.executemany(q, user_edit_tracking_data_list)
    
            q = "DROP TABLE eg_tracking_edit_user_details;"
            await connection.execute(q)
            
    print("Data inserted and eg_tracking_edit_user_details table deleted.")
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())