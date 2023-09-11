import os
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_test_meta SET visibility = 5 WHERE ID IN (
                    SELECT L5.ID
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_1_section_subscription AS ESS ON ESS.ID = L4.ID
                    LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L3.ID
                    WHERE ELTNM.l3_tag_id = 5 AND L3.level = 3 AND L0.ID = 521 AND L3.section_name = 'Current Affairs' AND ETM.visibility = 9 AND ETM.origin_wl_id = 1
                );
                '''
            await connection.execute(q)

    print(">>> Updated successfully")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())