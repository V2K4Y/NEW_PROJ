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
            # Create table for eg_l1_user_mapping
            q = '''
                CREATE TABLE eg_client_deals_for_post_sales (
                    ID SERIAL NOT NULL,
                    lead_squared_id VARCHAR(50) NOT NULL,
                    enabled_add_ons TEXT,
                    total_deal_amount NUMERIC(10, 2) NOT NULL,
                    due_date_validity INTEGER NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID)
                );
                '''
            await connection.execute(q)
            print('>> Table eg_client_deals_for_post_sales created!')

            q = '''
                CREATE TABLE eg_client_post_sales_transactions (
                    ID SERIAL NOT NULL,
                    client_deal_id INTEGER NOT NULL,
                    global_user_raised_by INTEGER NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    email_id VARCHAR(255) NOT NULL,
                    mobile VARCHAR(15) NOT NULL,
                    amount_received NUMERIC(10, 2) NOT NULL,
                    all_payment_mode_details TEXT NOT NULL,
                    txn_id VARCHAR(255) UNIQUE NOT NULL,
                    payment_mode VARCHAR(20),
                    gateway_id VARCHAR(255) UNIQUE,
                    is_paid BOOLEAN,
                    payment_received_date TIMESTAMP WITH TIME ZONE,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (client_deal_id) REFERENCES eg_client_deals_for_post_sales(ID),
                    FOREIGN KEY (global_user_raised_by) REFERENCES eg_global_users(ID)
                );
                '''
            await connection.execute(q)
            print('>> Table eg_client_post_sales_transactions created!')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())