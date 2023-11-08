import os
import asyncpg, asyncio
from dotenv import load_dotenv
from tornado.web import escape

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
        revenue_relationship_breakdown_to_skip = ['70', '100']
        q = '''
            SELECT EGFT.origin_wl_id, EGCR.account_id, EGCR.revenue_relationship_breakdown
            FROM eg_tracking_whitelabel_allowed_features_toggle EGFT
            INNER JOIN eg_affiliate_client_revenue_relationship AS EGCR ON EGCR.origin_wl_id = EGFT.origin_wl_id
            WHERE EGFT.feature_key = 'ft_allow_e_library' AND EGFT.date_created > '2023-07-31 23:59:59 +0000' AND EGCR.currently_active IS TRUE AND EGCR.revenue_relationship_breakdown != ALL($1::text[]);
            '''
        db_result_client_data = await connection.fetch(q, revenue_relationship_breakdown_to_skip)
    updated_revenue_relationship_list = []
    not_available_PT_200_origin_wl_ids = []
    for client_data in db_result_client_data:
        revenue_relationship_breakdown = escape.json_decode(client_data['revenue_relationship_breakdown'])
        if 'PT_2000' in revenue_relationship_breakdown and 'PT_1000' in revenue_relationship_breakdown:
            revenue_relationship_breakdown['PT_2000']['365'] = revenue_relationship_breakdown['PT_1000']['365'] / 4       # By default Live class base price is 200 and the E-Library base price is 50, To maintain the aspect ratio we are dividing by 4 in the live class base price and store in the E-library base price.
            updated_revenue_relationship_list.append([escape.json_encode(revenue_relationship_breakdown), client_data['origin_wl_id'], client_data['account_id']])
        else:
            not_available_PT_200_origin_wl_ids.append(client_data['origin_wl_id'])
                
 
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_affiliate_client_revenue_relationship
                SET revenue_relationship_breakdown = $1
                WHERE origin_wl_id = $2 AND account_id = $3;
                '''
            await connection.executemany(q, updated_revenue_relationship_list)
    
    print("E-libyary base peice updated Successfully")
    if not_available_PT_200_origin_wl_ids:
        print("These client_id have not PT_2000 ", not_available_PT_200_origin_wl_ids)
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())