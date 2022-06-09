import os, dotenv
import asyncpg, asyncio
from tornado import escape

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

    updated_revenue_relationship_breakdown_list = []
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, revenue_relationship_breakdown
            FROM eg_affiliate_client_revenue_relationship
            WHERE revenue_relationship_model_code = 1;
            '''
        db_result_client_revenue_relationship = await connection.fetch(q)

    for data in db_result_client_revenue_relationship:
        revenue_relationship_breakdown = escape.json_decode(data['revenue_relationship_breakdown'])
        for key in revenue_relationship_breakdown.keys():
            if "Before changing this value" in key:
                if "PT_1000" in key:
                    revenue_relationship_breakdown['PT_1000'] = revenue_relationship_breakdown.pop(key)
                if "PT_2000" in key:
                    revenue_relationship_breakdown['PT_2000'] = revenue_relationship_breakdown.pop(key)
                updated_revenue_relationship_breakdown_list.append([data['id'], escape.json_encode(revenue_relationship_breakdown)])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_affiliate_client_revenue_relationship
                SET revenue_relationship_breakdown = $2
                WHERE ID = $1;
                '''
            await connection.executemany(q, updated_revenue_relationship_breakdown_list)
    print(">>> Update package type in revenue_relationship_breakdown")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())