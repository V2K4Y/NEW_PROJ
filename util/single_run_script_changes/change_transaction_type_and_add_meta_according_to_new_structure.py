import os
import dotenv
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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
        q = "SELECT ID, transaction_type FROM eg_global_user_transaction WHERE transaction_type = ANY($1::INT[]);"
        db_result_customisation_transactions = await connection.fetch(q, [7, 8, 9, 10, 11, 12])
        print(">> data fetched for all customisation transactions")
        index = 1
        print(">> updating transaction type")
        for data in db_result_customisation_transactions:
            meta_data = dict()
            transaction_type = 0
            if data['transaction_type'] in [7, 10]:
                meta_data['template'] = "2" if data['transaction_type'] == 7 else "3"
                transaction_type = 7
            if data['transaction_type'] in [8, 11]:
                transaction_type = 8
            if data['transaction_type'] in [9, 12]:
                meta_data['template'] = "2" if data['transaction_type'] == 9 else "3"
                transaction_type = 9
           
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_user_transaction
                    SET transaction_type = $1, transaction_meta = $2
                    WHERE ID = $3;
                    '''
                await connection.execute(q, transaction_type, escape.json_encode(meta_data) if meta_data else None, data['id'])
                print("%s out of %s updated" % (index, len(db_result_customisation_transactions)), end="\r")
                index += 1
    print(">> Execution completed")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())