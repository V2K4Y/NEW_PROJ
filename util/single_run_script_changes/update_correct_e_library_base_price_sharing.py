import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz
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


async def getCorrectRevenueRelationshipBreakdown(connection, revenue_relationship_breakdown, course_pack_type, course_default_validity):
    client_sharing_percentage = 0
    q = '''
        SELECT meta_value
        FROM eg_general_configurations_data
        WHERE meta_key = $1; 
        '''
    base_price_sharing_prices_modal = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))
    # Get a random package type from existing revenue_relationship_breakdown to calculate sharing percentage
    pack_type = ""
    for random_pack_type in revenue_relationship_breakdown.keys():
        if random_pack_type != course_pack_type:
            pack_type = random_pack_type
            break
    for modal_type in base_price_sharing_prices_modal:
        if pack_type in base_price_sharing_prices_modal[modal_type]:
            client_sharing_percentage = revenue_relationship_breakdown[pack_type]['365'] / base_price_sharing_prices_modal[modal_type][pack_type]['365']
    revenue_relationship_breakdown[course_pack_type] = {course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][course_pack_type][course_default_validity] * client_sharing_percentage, 2)}
    return revenue_relationship_breakdown

async def addCorrectELibraryRevenueRelationship(pool, ebook_course_pack_type, ebook_course_default_validity, cutoff_date):
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, origin_wl_id, revenue_relationship_breakdown, account_id
            FROM eg_affiliate_client_revenue_relationship 
            where revenue_relationship_model_code = 1 and currently_active IS TRUE
                and revenue_relationship_breakdown::JSON->'%s'->>'%s' = '0' AND date_created > $1;
            ''' %(ebook_course_pack_type, ebook_course_default_validity)
        db_result_revenue_relationship = await connection.fetch(q, cutoff_date)
        async with connection.transaction():
            for client_data in db_result_revenue_relationship:
                revenue_relationship_modal = escape.json_decode(client_data['revenue_relationship_breakdown'])
                updated_revenue_relationship_modal = await getCorrectRevenueRelationshipBreakdown(connection, revenue_relationship_modal, ebook_course_pack_type, ebook_course_default_validity)
                q = '''
                    UPDATE eg_affiliate_client_revenue_relationship 
                    SET currently_active = NULL 
                    WHERE ID = $1;
                    '''
                await connection.execute(q, client_data['id'])
                q = '''
                    INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                    VALUES($1, $2, $3, $4, $5) RETURNING ID;
                    '''
                await connection.execute(q, client_data['origin_wl_id'], client_data['account_id'], 1, escape.json_encode(updated_revenue_relationship_modal), True)
                print("Correct E-Library revenue_relationship_breakdown added for the client ID: %s" % client_data['origin_wl_id'])

    print(">>> Clients E-Library revenue_relationship_breakdown correct data added successfully.")

async def updateCorrectELibraryUpcomingRevenueSharing(pool, ebook_course_pack_type, ebook_course_default_validity, cutoff_date):
    incorrect_upcoming_revenue_sharing_data = []
    async with pool.acquire() as connection: 
        # get client details 
        q = '''
            SELECT EWCF.client_id, EWCF.meta_value
            FROM eg_whitelabel_client_features AS EWCF
            INNER JOIN eg_affiliate_client_revenue_relationship AS CRR ON CRR.origin_wl_id = EWCF.client_id
            WHERE EWCF.meta_key = $1 AND CRR.date_created > $2 AND CRR.currently_active IS TRUE;
            '''
        db_result_clients = await connection.fetch(q, 'ft_upcoming_revenue_sharing', cutoff_date)
        for client in db_result_clients :
            # separate cap limit 
            cap_value = escape.json_decode(client['meta_value'])
            cap_limit_revenew_model = cap_value['cap_limit_revenew_model']
            if cap_limit_revenew_model['model_code'] == 1 and cap_limit_revenew_model['model_breakdown'].get(ebook_course_pack_type, None) and cap_limit_revenew_model['model_breakdown'][ebook_course_pack_type][ebook_course_default_validity] == 0:
                cap_value['cap_limit_revenew_model']['model_breakdown'] = await getCorrectRevenueRelationshipBreakdown(connection, cap_limit_revenew_model['model_breakdown'], ebook_course_pack_type, ebook_course_default_validity)
                incorrect_upcoming_revenue_sharing_data.append((escape.json_encode(cap_value), client['client_id'], 'ft_upcoming_revenue_sharing'))
        if incorrect_upcoming_revenue_sharing_data:
            async with connection.transaction():
                q = '''
                    UPDATE eg_whitelabel_client_features 
                    SET meta_value = $1
                    WHERE client_id = $2 AND meta_key = $3;
                    '''
                await connection.executemany(q, incorrect_upcoming_revenue_sharing_data)
        print(">>> Correct upcoming E-Library revenue sharing data updated successfully.")

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    ebook_course_pack_type, ebook_course_default_validity = os.getenv('EBOOK_COURSE_PACK_TYPE'), os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY')
    # Used cutoff_date as july 31, 2023
    cutoff_date = datetime.strptime('2023-07-31 23:59:59', "%Y-%m-%d %H:%M:%S").replace(tzinfo=tz.gettz('UTC'))

    await updateCorrectELibraryUpcomingRevenueSharing(pool, ebook_course_pack_type, ebook_course_default_validity, cutoff_date)
    await addCorrectELibraryRevenueRelationship(pool, ebook_course_pack_type, ebook_course_default_validity, cutoff_date)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())