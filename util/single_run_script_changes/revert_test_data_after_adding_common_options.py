import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


BACKUP_DB_PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
BACKUP_DB_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (BACKUP_DB_PG_CONFIG['user'], BACKUP_DB_PG_CONFIG['pass'],BACKUP_DB_PG_CONFIG['host'], BACKUP_DB_PG_CONFIG['port'], BACKUP_DB_PG_CONFIG['database'])


LIVE_PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
LIVE_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (LIVE_PG_CONFIG['user'], LIVE_PG_CONFIG['pass'], LIVE_PG_CONFIG['host'], LIVE_PG_CONFIG['port'], LIVE_PG_CONFIG['database'])


async def main():
    test_ids = [57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,55678,56345,56346,56378,56379,56380,56381,56382,56748,56749,56917,56920,56918,56919,56921,56923,56926,56927,56928,56929,55733,56350,56351,56349,56674,56675,56676,56677,56864,56865,56953,56954,56955,56956,56957,56963,56964,56965,56966,56967]

    backup_pool = await asyncpg.create_pool(BACKUP_DB_PG_CONFIG['dsn'], min_size=1, max_size=1)
    live_pool = await asyncpg.create_pool(LIVE_PG_CONFIG['dsn'], min_size=1, max_size=1)

    batch_size = 10
    for id_index in range(0, len(test_ids), batch_size):
        print('>>> Batch: %s / %s' % (id_index // batch_size + 1, len(test_ids) // batch_size))
        curr_batch_test_ids = [l5_id for l5_id in test_ids[id_index : id_index + batch_size]]
        async with backup_pool.acquire() as connection:
            q = '''
                SELECT ID, qdata, answer
                FROM eg_tests
                WHERE ID = ANY($1::INT[]);
                '''
            db_result_backup_test_data = await connection.fetch(q, curr_batch_test_ids)
    
        for backup_data in db_result_backup_test_data:
            l5_id = backup_data['id']
            print('Reverting l5_id', l5_id)
            async with live_pool.acquire() as connection:
                async with connection.transaction():
                    q = 'UPDATE eg_tests SET qdata = $1, answer = $2 WHERE ID = $3;'
                    await connection.execute(q, backup_data['qdata'], backup_data['answer'], l5_id)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())