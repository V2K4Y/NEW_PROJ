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

async def updateCourseBasePrice(course_pack_type, course_default_validity, course_feature_key, course_name):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT ON (origin_wl_id) origin_wl_id, account_id, revenue_relationship_breakdown
            FROM eg_affiliate_client_revenue_relationship
            WHERE revenue_relationship_model_code = 1 AND currently_active AND origin_wl_id IN (
                SELECT client_id
                FROM eg_whitelabel_client_features
                WHERE meta_key = $1
            );
            '''
        db_result_client_data = await connection.fetch(q, course_feature_key)
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1; 
            '''
        base_price_sharing_prices_modal = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))
    updated_revenue_relationship_list = []
    for client_data in db_result_client_data:
        revenue_relationship_breakdown = escape.json_decode(client_data['revenue_relationship_breakdown'])
        if course_pack_type not in revenue_relationship_breakdown:
            # Get a random package type from existing revenue_relationship_breakdown to calculate sharing percentage
            pack_type = next(iter(revenue_relationship_breakdown.keys()))
            for modal_type in base_price_sharing_prices_modal:
                if pack_type in base_price_sharing_prices_modal[modal_type]:
                    client_sharing_percentage = revenue_relationship_breakdown[pack_type]['365'] / base_price_sharing_prices_modal[modal_type][pack_type]['365']
                    revenue_relationship_breakdown[course_pack_type] = {course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][course_pack_type][course_default_validity] * client_sharing_percentage, 2)}
                    updated_revenue_relationship_list.append([client_data['origin_wl_id'], client_data['account_id'], escape.json_encode(revenue_relationship_breakdown)])
                    print("Revenue Relationship Breakdown Modal updated for the client ID: %s" % client_data['origin_wl_id'])
                    break

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship
            q = '''
                UPDATE eg_affiliate_client_revenue_relationship 
                SET currently_active = NULL 
                WHERE origin_wl_id = ANY($1::INT[]);
                '''
            await connection.execute(q, [client_data[0] for client_data in updated_revenue_relationship_list])
            # Adding new entry for revenue sharing including Live class, Video Course or E-Library in eg_affiliate_client_revenue_relationship
            q = '''
                INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                VALUES($1, $2, 1, $3, true);
                '''
            await connection.executemany(q, updated_revenue_relationship_list)
    
    print("%s base price updated Successfully" % course_name)

async def main():
    # courses_pack_details list used to store data set of Live class, Video course and E-Library package details.
    courses_pack_details = [
        [os.getenv('VIDEO_COURSE_PACK_TYPE'), os.getenv('VIDEO_COURE_DEFAULT_VALIDITY'), 'ft_allow_video_course', 'Video Course'],
        [os.getenv('EBOOK_COURSE_PACK_TYPE'), os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY'), 'ft_allow_e_library', 'E-Library'],
        [os.getenv('LIVE_CLASS_COURSE_PACK_TYPE'), os.getenv('LIVE_CLASS_COURSE_DEFAULT_VALIDITY'), 'ft_allow_live_classes', 'Live Class']
    ]

    # Loop required to update Live class, video course and E-library base prices if these features are already enabled for the clients.
    for course_details in courses_pack_details:
        await updateCourseBasePrice(course_details[0],course_details[1], course_details[2], course_details[3])



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())