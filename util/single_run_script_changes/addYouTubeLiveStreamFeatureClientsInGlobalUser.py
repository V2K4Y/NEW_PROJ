import os, asyncpg, asyncio
from datetime import datetime
from dotenv import load_dotenv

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

YOUTUBE_LIVE_STREAM_ENABLED_CLIENTS_LIST = [
    ['demo-site-dd42e8.edugorilla.com', 0, '2023-11-23'],
    ['nationaldemo.edugorilla.org', 0, '2023-11-23'],
    ['decimalcoaching.com', 1325, '2023-08-02'],
    ['uptoselection.in', 1325, '2023-08-10'],
    ['excellencestudy.in', 1325, '2023-08-16'],
    ['heggondlogics.online', 1325, '2023-08-29'],
    ['successformula.in.net', 1325, '2023-09-08'],
    ['studentzones.in', 1325, '2023-09-19'],
    ['truthsuccess.com', 1325, '2023-09-23'],
    ['practice.meandmath.com', 1325, '2023-09-28'],
    ['www.victoryvita.in.net', 1325, '2023-10-09'],
    ['studycircle.net.in', 1325, '2023-10-09'],
    ['lotusacademy.online', 1325, '2023-10-17'],
    ['mrkc.org.in', 1325, '2023-10-19'],
    ['educativbeing.motivbeing.com', 1325, '2023-10-20'],
    ['avmclasses.com', 1325, '2023-11-02'],
    ['aadiaan.com', 1325, '2023-11-03'],
    ['thescienceera.in', 1325, '2023-11-03'],
    ['courses.egyaanhub.in', 1325, '2023-11-04'],
    ['eduportalhub.com', 1325, '2023-11-08'],
    ['onlinetest.k2racademia.in', 2000, '2023-11-17'],
    ['globalmicroeducation.co.in', 5000, '2023-11-20']
]

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        for client_data in YOUTUBE_LIVE_STREAM_ENABLED_CLIENTS_LIST:
            # Adding client ids in a list YOUTUBE_LIVE_STREAM_ENABLED_CLIENTS_LIST
            q = '''
                SELECT ID
                FROM eg_whitelabel_clients
                WHERE domain = $1;
                '''
            client_id = await connection.fetchval(q, client_data[0])

            async with connection.transaction():
                q = '''
                    INSERT INTO eg_global_user_offline_transaction (origin_wl_id, transaction_type, transaction_amount, date_created) 
                    VALUES($1, $2, $3, $4);
                    '''
                await connection.execute(q, client_id, 5, client_data[1], datetime.strptime(client_data[2], "%Y-%m-%d"))       # Here transaction_type = 5 represents payment for YouTube Live streaming
                q = '''
                    INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) 
                    VALUES ($1, $2, $3);
                    '''
                await connection.execute(q, client_id, 'ft_allow_youtube_livestreaming', '1')
                q = '''
                    INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) 
                    VALUES($1, $2, $3, $4);
                    '''
                await connection.execute(q, 901, client_id, 'ft_allow_youtube_livestreaming', 1)           # Add 901 - Kshitij Srivastava as a default for those clients which have already YouTube Live Stream feature enabled.
                print(">> Registerd YouTube Live Stream fetaure In Global User of Client ID : %s" % client_id)

    print(">> Successfull Update YouTube Live Stream feature for clients in Global User.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())