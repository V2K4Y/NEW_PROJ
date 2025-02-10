import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape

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

    print(">> Preparing live class enabled data")
    async with pool.acquire() as connection:
        q = '''
            SELECT client_id, meta_key, meta_value
            FROM eg_whitelabel_client_features
            WHERE meta_key = ANY($1::TEXT[])
            ORDER BY client_id;
            '''
        db_result_live_class_enable_data = await connection.fetch(q, ['ft_allow_live_classes', 'ft_paid_zoom_account_live_class'])
   
    live_class_feature_data = dict()
    for live_class_data in db_result_live_class_enable_data:
        if live_class_data['meta_key'] == 'ft_allow_live_classes' and live_class_data['meta_value']:
            data = {'ft_allow_live_classes' : int(live_class_data['meta_value'])}
            if live_class_data['client_id'] in live_class_feature_data:
                live_class_feature_data[live_class_data['client_id']].update(data)
            else:
                live_class_feature_data[live_class_data['client_id']] = data
        if live_class_data['meta_key'] == 'ft_paid_zoom_account_live_class':
            data = {'ft_paid_zoom_account_live_class' : str(live_class_data['meta_value'])}
            if live_class_data['client_id'] in live_class_feature_data:
                live_class_feature_data[live_class_data['client_id']].update(data)
            else:
                live_class_feature_data[live_class_data['client_id']] = data


    for client_id in live_class_feature_data:
        print("updating 'ft_paid_zoom_account_live_class' data for client:", client_id)
        async with pool.acquire() as connection: 
            async with connection.transaction():
                if 'ft_paid_zoom_account_live_class' in live_class_feature_data[client_id]:
                    if 'ft_allow_live_classes' not in live_class_feature_data[client_id]:
                        meta_data = {live_class_feature_data[client_id]['ft_paid_zoom_account_live_class'] : '1'}
                    else:
                        meta_data = {live_class_feature_data[client_id]['ft_paid_zoom_account_live_class'] : live_class_feature_data[client_id]['ft_allow_live_classes']}
                    q = '''
                        UPDATE eg_whitelabel_client_features
                        SET meta_value = $1
                        WHERE meta_key = $2 AND client_id = $3;
                        '''
                    await connection.execute(q, escape.json_encode(meta_data), 'ft_paid_zoom_account_live_class', client_id)
                else:
                    q = "INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value) VALUES ($1, $2, $3);"
                    await connection.execute(q, client_id, 'ft_paid_zoom_account_live_class', escape.json_encode({"100" : live_class_feature_data[client_id]['ft_allow_live_classes']}))

    print()
    # Fetching only last tranction of each client
    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT ON (EGUT.origin_wl_id) EGUT.origin_wl_id, EGUT.ID
            FROM eg_global_user_transaction AS EGUT
            INNER JOIN eg_whitelabel_client_features AS EWCF ON EWCF.client_id = EGUT.origin_wl_id
            WHERE EGUT.transaction_type = $1 AND EWCF.meta_key = $2
            ORDER BY EGUT.origin_wl_id, EGUT.date_created DESC;
            '''
        db_result_live_class_transaction_data = await connection.fetch(q, 2, 'ft_allow_live_classes')

    for transaction_data in db_result_live_class_transaction_data:
        print("Updating global user transaction data for client id: ",  transaction_data['origin_wl_id'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                # Updating last transactionof each client
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                paid_zoom_account_live_class_data = await connection.fetchval(q, 'ft_paid_zoom_account_live_class', transaction_data['origin_wl_id'])

                q = '''
                    UPDATE eg_global_user_transaction
                    SET transaction_meta = $1
                    WHERE ID = $2
                    '''
                await connection.execute(q, paid_zoom_account_live_class_data, transaction_data['id'])

    # print(">> Global user transaction data updated")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())