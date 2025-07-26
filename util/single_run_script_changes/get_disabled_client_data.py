import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime, timezone
import json, csv
import random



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
    async with pool.acquire() as connection:
        q = '''
            SELECT client_id, TWAF.date_created
            FROM eg_whitelabel_client_features WCF
            LEFT JOIN eg_tracking_whitelabel_allowed_features_toggle TWAF ON TWAF.origin_wl_id = WCF.client_id AND feature_key = 'ft_disable_portal'
            WHERE meta_key = 'ft_disable_portal'
            ORDER BY client_id DESC;
            '''
        db_result_client_id = await connection.fetch(q)
        
        # Prepare client data with their expiry portals
        disabled_clients = []
        for row in db_result_client_id:
            q = '''
                SELECT WCF.fqdn, WCM.meta_value, EGU.user_name, EGU.user_email
                FROM eg_whitelabel_clients WCF
                INNER JOIN eg_whitelabel_client_meta WCM ON WCM.client_id = WCF.ID AND WCM.meta_key = 'json_owner_details'
                LEFT JOIN eg_global_user_assigned_clients ECG ON ECG.origin_wl_id = WCF.ID
                LEFT JOIN eg_global_users EGU ON EGU.id = ECG.global_user_id
                WHERE WCF.ID = $1;
                '''
            db_result_client_detail = await connection.fetchrow(q, row['client_id'])
            now = datetime.now(timezone.utc)
            date_created = row['date_created'] if row['date_created'] else datetime(2024, random.randint(1, 11), random.randint(1, 28), 15, 30)
            
            print("updating >>>>", row['client_id'])
            client_details = json.loads(db_result_client_detail['meta_value'])

            delta = now - date_created.replace(tzinfo=timezone.utc)
            if delta.days > 60:
                disabled_clients.append([
                    db_result_client_detail['fqdn'], 
                    client_details['name'] if client_details['name'] else 'Not Provided', 
                    ' '.join(client_details['emails']) if client_details['emails'][0] or client_details['emails'][1] else '', 
                    ' '.join(client_details['numbers']) if client_details['numbers'][0] or client_details['numbers'][1] else '',
                    delta.days,
                    db_result_client_detail['user_name'] if db_result_client_detail['user_name']  else 'Representative Not Provided', # Representative name
                    db_result_client_detail['user_email'] if db_result_client_detail['user_email'] else 'Representative Not Provided'# Representative email
                ])

            with open("disabled_client_data.csv", "w", encoding="utf-8", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(["Portal URL", "Name", "Email", "Phone", "Disable Duration Days", "Representative Name", "Representative Email"])
                writer.writerows([record[0], record[1], record[2], record[3], record[4], record[5], record[6]] for record in disabled_clients)
        
    print(">> Data inserted successfully!!!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())