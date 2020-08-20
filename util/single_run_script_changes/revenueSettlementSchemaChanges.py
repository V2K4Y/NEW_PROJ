import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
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
        # CREATE TABLE "Affiliate" and "Client" relationship table
        q = '''
            CREATE TABLE eg_affiliate_client_revenue_relationship (
                ID SERIAL NOT NULL,
                origin_wl_id INTEGER NOT NULL,
                razor_pay_account_id TEXT NOT NULL,
                revenue_relationship_model_code INTEGER NOT NULL,
                revenue_relationship_breakdown TEXT NOT NULL,
                currently_active BOOLEAN NOT NULL DEFAULT FALSE,
                date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                PRIMARY KEY(ID),
                FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
                UNIQUE(origin_wl_id, currently_active)
            );
            '''
        await connection.execute(q)

        q = "SELECT id, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)


    for wlc in wl_clients:
        print('>> Updating for client:', wlc['domain'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update payment temp session table
                q = "ALTER TABLE eg_%s_payment_temp_session ADD COLUMN amount NUMERIC(7, 2);" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_payment_temp_session ADD COLUMN client_earning NUMERIC(7, 2);" % wlc['id']
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ADD COLUMN client_earning_relationship_id INTEGER
                    REFERENCES eg_affiliate_client_revenue_relationship(ID);
                    ''' % wlc['id']
                await connection.execute(q)

                # Update payment table
                q = "ALTER TABLE eg_%s_payment_transactions ADD COLUMN client_earning NUMERIC(7, 2);" % wlc['id']
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ADD COLUMN client_earning_relationship_id INTEGER
                    REFERENCES eg_affiliate_client_revenue_relationship(ID);
                    ''' % wlc['id']
                await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
