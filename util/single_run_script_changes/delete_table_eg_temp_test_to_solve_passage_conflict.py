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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = $1"
        cron_id_to_be_deleted = await connection.fetchval(q, 'mergePassageWithQuestionStringAccordingL2Id.py')
        async with connection.transaction():
            q = "DROP TABLE eg_temp_test_to_solve_passage_conflict;"
            await connection.execute(q)
            
            if cron_id_to_be_deleted:
                q = "DELETE FROM eg_cron_services_log WHERE cron_id = $1;"
                await connection.execute(q, cron_id_to_be_deleted)

                q = "DELETE FROM eg_cron_services WHERE ID = $1;"
                await connection.execute(q, cron_id_to_be_deleted)
        print(">> Table eg_temp_test_to_solve_passage_conflict deleted successfully.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())