import os, json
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

# this will return addtional users list, which is created at time of creating portal.
async def getDefaultUsers(pool):
    async with pool.acquire() as connection:
        q = '''
        SELECT meta_value
        FROM eg_general_configurations_data
        WHERE meta_key = $1;
        '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
    additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]
    return additional_users

async def main(): 
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection: 
        # get client details 
        q = 'SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1;'
        db_result_clients = await connection.fetch(q, 'ft_upcoming_revenue_sharing')
        # Get additional users whose transaction need to be excluded when calculating cap limit
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
        additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]
        for client in db_result_clients :
            # separate cap limit 
            cap_value = json.loads(client['meta_value'])
            cap_limit = cap_value['cap_limit']
            cap_limit_revenew_model = cap_value['cap_limit_revenew_model']
            update_revenue_sharing = False                                     # update_revenue_sharing will be "True" if we need to update revenue relationship 
            # check cap limit is enabled based on transaction amount or transaction count or date
            # if cap limit is based on date then check current date is greater than cap_limit_date or not.  
            # if cap limit is based on transaction amount then fetch total transaction amount 
            # if it is based on transaction count then fetch total number of transaction
            
            if cap_value['cap_limit_type'] == "cap_limit_date":
                current_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC')).astimezone(tz=tz.gettz('Asia/Kolkata'))
                cap_limit_date = datetime.strptime(cap_limit, "%Y-%m-%d %H:%M:%S %z") 
                if current_date > cap_limit_date :
                    update_revenue_sharing = True

            else: 
                q_select_column = "SUM(PT.amount)::FLOAT" if cap_value['cap_limit_type'] == 'transaction_amount' else "COUNT(1) OVER()"
                # get total transaction of the client 
                q = '''
                    SELECT %s FROM eg_%s_payment_transactions AS PT 
                    INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
                    WHERE NOT EU.user_email = ANY($1::TEXT[]);
                    ''' % (q_select_column, client['client_id'], client['client_id'])
                total_transactions = await connection.fetchval(q, additional_users)
                total_transactions = total_transactions if total_transactions else 0
                    
                # check for cap limit 
                if float(cap_limit) <= total_transactions :
                    update_revenue_sharing = True

            if update_revenue_sharing :
                async with connection.transaction():
                    # update the revenue sharing at 
                    q = '''
                        UPDATE eg_affiliate_client_revenue_relationship SET revenue_relationship_model_code=$1, revenue_relationship_breakdown=$2 WHERE origin_wl_id=$3;
                        '''
                    await connection.execute(q, cap_limit_revenew_model['model_code'], json.dumps(cap_limit_revenew_model['model_breakdown']), client['client_id'])
                    q = "DELETE FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;"
                    await connection.execute(q, client['client_id'], 'ft_upcoming_revenue_sharing')
                    print(">> Revenue relationship Updated for ", client['client_id'])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())