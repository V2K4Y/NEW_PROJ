from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    domain = ['testseries.edugorilla.com', 'elfacademia.com', 'mymaxacademy.com', 'mytestex.com', 'preparationexams.com', 'examportal.cvacademy.in', 'myexamcrack.com', 'dishahub.com', 'gibbonforschool.edugorilla.com', 'preparationexams.com', 'mocktest247.com', 'fleamartedutest.com', 'competitionskul.co.in', 'mocktest.sarvjankari.com', 'loganpluspoint.in', 'testyourstats.in', 'questofeducation.com', 'exam.campuscredentials.com', 'testguruonline.com', 'elearn.dpsfarrukhabad.org', 'eepltest.in', 'gyanubhav.in', 'educompusoft.com', 'learnica.co.in', 'ugcnettbr.talentblazer.in', 'testseries.collegedunia.com', 'exam.ambitiousbaba.com', 'pathprism.in', 'examgoogle.in', 'iamnotfailed.com', 'myprepxl.com', 'gbrl.co.in', 'pariksharthi.live']

    async with pool.acquire() as connection:
        q = "SELECT ID  FROM eg_whitelabel_clients WHERE domain = ANY($1::TEXT[]);"
        db_result_client_id = await connection.fetch(q, domain)
        client_feature_data = [[row['id'], 'ft_allow_sms_provider', '2'] for row in db_result_client_id]
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features
                (client_id, meta_key, meta_value)
                VALUES ($1, $2, $3);
                '''
            await connection.executemany(q, client_feature_data)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())