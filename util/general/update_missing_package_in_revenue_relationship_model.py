import os, asyncpg, asyncio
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
    client_id = None
    missing_pack_types_list = []

    if client_id is None or len(missing_pack_types_list) == 0:
        return print("Please specify the client_id and missing_pack_types_list variable value.")

    async with pool.acquire() as connection:
        q = '''
            SELECT account_id, revenue_relationship_breakdown
            FROM eg_affiliate_client_revenue_relationship
            WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
            '''
        client_revenue_relationship_data = await connection.fetchrow(q, client_id)

        if client_revenue_relationship_data:
            revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])

            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = $1; 
                '''
            base_price_sharing_prices_modal = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))
            # Get a random package type from existing revenue_relationship_breakdown to calculate sharing percentage
            pack_type = next(iter(revenue_relationship_breakdown.keys()))
            client_sharing_percentage = None
            is_revenue_relationship_modal_updated = False
            for modal_type in base_price_sharing_prices_modal:
                if pack_type in base_price_sharing_prices_modal[modal_type]:
                    client_sharing_percentage = revenue_relationship_breakdown[pack_type]['365'] / base_price_sharing_prices_modal[modal_type][pack_type]['365']

            if client_sharing_percentage is None:
                return print("Error getting in sharing of the client (client_sharing_percentage).")

            for missing_pack_type in missing_pack_types_list:
                if missing_pack_type in revenue_relationship_breakdown:
                    print("---> Pack type %s already exist in revenue relationship modal." % missing_pack_type)
                    continue
                for modal_type in base_price_sharing_prices_modal:
                    if missing_pack_type in base_price_sharing_prices_modal[modal_type]:
                        revenue_relationship_breakdown[missing_pack_type] = { validity : round(price * client_sharing_percentage, 2) for validity, price in base_price_sharing_prices_modal[modal_type][missing_pack_type].items() }
                        print(">>> Adding missing package %s in client revenue relationship modal" % missing_pack_type)
                        is_revenue_relationship_modal_updated = True
                        break
            # Prevent update if package already added in client revenue model.
            if is_revenue_relationship_modal_updated is False:
                return print("No changes in client revenue modal, already updated.")

            async with connection.transaction():
                # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                q = '''
                    UPDATE eg_affiliate_client_revenue_relationship 
                    SET currently_active = NULL 
                    WHERE origin_wl_id = $1;
                    '''
                await connection.execute(q, client_id)
                # Adding new entry for revenue sharing including missing pacakges in eg_affiliate_client_revenue_relationship
                q = '''
                    INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                    VALUES($1, $2, $3, $4, $5);
                    '''
                await connection.execute(q, client_id, client_revenue_relationship_data['account_id'], 1, escape.json_encode(revenue_relationship_breakdown), True)
                
    print(">>> Updated data successfully")
        

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())