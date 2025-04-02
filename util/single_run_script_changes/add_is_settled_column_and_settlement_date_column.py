import os, dotenv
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
    apple_fiscal_calendar = [
        [   # 2023 calender
            ["2022-09-25 00:00:00+0000", "2022-10-29 23:59:59+0000"], #Quarter 1
            ["2022-10-30 00:00:00+0000", "2022-11-26 23:59:59+0000"],
            ["2022-11-27 00:00:00+0000", "2022-12-31 23:59:59+0000"],
            ["2023-01-01 00:00:00+0000", "2023-02-04 23:59:59+0000"], #Quarter 2
            ["2023-02-05 00:00:00+0000", "2023-03-04 23:59:59+0000"],
            ["2023-03-05 00:00:00+0000", "2023-04-01 23:59:59+0000"],
            ["2023-04-02 00:00:00+0000", "2023-05-06 23:59:59+0000"], #Quarter 3
            ["2023-05-07 00:00:00+0000", "2023-06-03 23:59:59+0000"],
            ["2023-06-04 00:00:00+0000", "2023-07-01 23:59:59+0000"],
            ["2023-07-02 00:00:00+0000", "2023-08-05 23:59:59+0000"], #Quarter 4
            ["2023-08-06 00:00:00+0000", "2023-09-02 23:59:59+0000"],
            ["2023-09-03 00:00:00+0000", "2023-09-30 23:59:59+0000"]
        ],
        [   # 2024 calender
            ["2023-10-01 00:00:00+0000", "2023-11-04 23:59:59+0000"], #Quarter 1
            ["2023-11-05 00:00:00+0000", "2023-12-02 23:59:59+0000"],
            ["2023-12-03 00:00:00+0000", "2023-12-30 23:59:59+0000"],
            ["2023-12-31 00:00:00+0000", "2024-02-03 23:59:59+0000"], #Quarter 2
            ["2024-02-04 00:00:00+0000", "2024-03-02 23:59:59+0000"],
            ["2024-03-03 00:00:00+0000", "2024-03-30 23:59:59+0000"],
            ["2024-03-31 00:00:00+0000", "2024-05-04 23:59:59+0000"], #Quarter 3
            ["2024-05-05 00:00:00+0000", "2024-06-01 23:59:59+0000"],
            ["2024-06-02 00:00:00+0000", "2024-06-29 23:59:59+0000"],
            ["2024-06-30 00:00:00+0000", "2024-08-03 23:59:59+0000"], #Quarter 4
            ["2024-08-04 00:00:00+0000", "2024-08-31 23:59:59+0000"],
            ["2024-09-01 00:00:00+0000", "2024-09-28 23:59:59+0000"]
        ],
        [   # 2025 calender
            ["2024-09-29 00:00:00+0000", "2024-11-02 23:59:59+0000"], #Quarter 1
            ["2024-11-03 00:00:00+0000", "2024-11-30 23:59:59+0000"],
            ["2024-12-01 00:00:00+0000", "2024-12-28 23:59:59+0000"],
            ["2024-12-29 00:00:00+0000", "2025-02-01 23:59:59+0000"], #Quarter 2
            ["2025-02-02 00:00:00+0000", "2025-03-01 23:59:59+0000"],
            ["2025-03-02 00:00:00+0000", "2025-03-29 23:59:59+0000"],
            ["2025-03-30 00:00:00+0000", "2025-04-03 23:59:59+0000"], #Quarter 3
            ["2025-04-04 00:00:00+0000", "2025-05-31 23:59:59+0000"],
            ["2025-06-01 00:00:00+0000", "2025-06-28 23:59:59+0000"],
            ["2025-06-29 00:00:00+0000", "2025-07-02 23:59:59+0000"], #Quarter 4
            ["2025-07-03 00:00:00+0000", "2025-08-30 23:59:59+0000"],
            ["2025-08-31 00:00:00+0000", "2025-09-27 23:59:59+0000"]
        ]
    ]
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
        async with connection.transaction():
            # Altering table all_wl_clients_transactions
            q = '''
                ALTER TABLE all_wl_client_payment_transactions
                ADD COLUMN is_settled BOOLEAN;
                '''
            await connection.execute(q)
            print(">>>> 'is_settled' column added into all_wl_client_payment_transactions.")

            q = '''
                INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                VALUES($1, $2);
                '''
            await connection.execute(q, 'fiscal_calendar_data', escape.json_encode(apple_fiscal_calendar))
            print(">>>> 'fiscal_calendar_data' data inserted into eg_general_configurations_data.")

            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ADD COLUMN settlement_date TEXT;
                    ''' % wlc['id']
                await connection.execute(q)
            print('>>>> settlement_date column added into eg_payment_transactions.')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())