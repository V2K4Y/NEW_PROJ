import os, asyncpg, asyncio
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    client_id = 3511
    old_package_id = 944
    updated_package_id = 958

    async with pool.acquire() as connection:
        q = '''
            SELECT UIPM.user_id
            FROM eg_%s_user_id_package_map AS UIPM
            INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID = UIPM.package_id
            WHERE EPWC.ID = $1;
            ''' % (client_id, client_id)
        db_result_users_with_government_exams = await connection.fetch(q, old_package_id)
        user_ids = [user['user_id'] for user in db_result_users_with_government_exams]
        print(">>> Updating for user ids", user_ids)
        async with connection.transaction():
            q = "UPDATE eg_%s_payment_transactions SET package_id = $1 WHERE user_id = ANY($2::INT[]) AND package_id = $3;" % client_id
            await connection.execute(q, updated_package_id, user_ids, old_package_id)

            q = "UPDATE eg_%s_user_id_package_map SET package_id = $1 WHERE user_id = ANY($2::INT[]) AND package_id = $3;" % client_id
            await connection.execute(q, updated_package_id, user_ids, old_package_id)

        print(">>> Updated Successfully")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())