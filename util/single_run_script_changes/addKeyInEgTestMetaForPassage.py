import os, json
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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    
    if db_commit:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = 'ALTER TABLE eg_test_meta ADD COLUMN has_passage BOOLEAN NOT NULL DEFAULT FALSE;'
                await connection.execute(q)
        print('>> Altered eg_test_meta table')

    # Get all L2 ids
    print(">> Gathering all L2 ids")
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_exams WHERE level=2;'
        L2s = await connection.fetch(q)
    
    for L2 in L2s:
        # Get all qdata according to the L2 id
        print(">> Gathering all tests for L2 id: %s" % L2['id'])
        async with pool.acquire() as connection:
            q = '''
                SELECT ET.ID, ET.qdata
                FROM eg_tests AS ET
                INNER JOIN eg_sections AS ES ON ES.ID=ET.section_id
                WHERE ES.exam_id=$1;
                '''
            tests = await connection.fetch(q, L2['id'])
        
        test_ids_with_passage_for_update = []
        for test in tests:
            test_id = test['id']
            qdata = json.loads(test['qdata'])
            for sec_idx, sec in enumerate(qdata['sec_details']):
                passages = sec.get('passages')
                if not passages:
                    continue
                # If the section has the has_passage key then add that test id into test_ids_with_passage and break the section loop
                test_ids_with_passage_for_update.append([test_id])
                break

        batch_size = 50
        for ts_idx in range(0, len(test_ids_with_passage_for_update), batch_size):
            curr_batch_test_ids_with_passage_for_update = test_ids_with_passage_for_update[ts_idx : ts_idx + batch_size]
            # Update eg_test_meta
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = 'UPDATE eg_test_meta SET has_passage=TRUE WHERE ID=$1;'
                    await connection.executemany(q, curr_batch_test_ids_with_passage_for_update)
            print('  |  Updated test_meta: %s/%s' % ((ts_idx + len(curr_batch_test_ids_with_passage_for_update)), len(test_ids_with_passage_for_update)), end='\r')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=True))