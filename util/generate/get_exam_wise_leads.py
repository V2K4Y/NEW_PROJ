import asyncpg, asyncio
import csv, os
from dotenv import load_dotenv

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
    l2_ids = []
    if not l2_ids:
        print('Please mention the L2-ids')
        return

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = '''
            SELECT * FROM (
                SELECT DISTINCT ON (EU.ID) EU.ID, EE.exam_name, EU.user_name, EU.user_email, EU.user_phone
                FROM eg_1_users AS EU
                INNER JOIN eg_1_user_report AS EUR ON (EUR.user_id = EU.ID)
                INNER JOIN eg_tests AS ET ON (ET.ID = EUR.test_id)
                INNER JOIN eg_sections AS ES ON (ES.ID = ET.section_id)
                INNER JOIN eg_exams AS EE ON (EE.ID = ES.exam_id)
                WHERE EE.ID = ANY($1::INT[]) AND EU.date_created >= CURRENT_DATE - INTERVAL '6 MONTHS' AND EU.user_phone IS NOT NULL
                ORDER BY EU.ID, EE.exam_name, EU.user_name            
            ) AS T1
            ORDER BY exam_name, user_name;
            '''
        db_result_lead_data = await connection.fetch(q, l2_ids)

    leads = [[_['exam_name'],_['user_name'],_['user_email'],_['user_phone']] for _ in db_result_lead_data]
      
    header_fields = ['Exam Name', 'Name', 'Email', 'Phone']  
    with open('exam_wise_leads.csv', 'w', encoding='utf-8', newline='') as f: 
        write = csv.writer(f) 
        write.writerow(header_fields) 
        write.writerows(leads) 

    exit('Done')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())