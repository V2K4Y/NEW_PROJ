import os
import asyncpg
import asyncio
from dotenv import load_dotenv


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    from_access_level, to_access_level, support_team_member_mails = 6, 3, (
        'nishabiswas@edugorilla.org',         # Nisha Biswas       || 8258800714
        'priyanshirajput@edugorilla.org',     # Priyanshi Rajput   || 9236472880
        'devbratgoswami@edugorilla.org',      # Devbrat Goswami    || 6388754955
        'mohdsaif@edugorilla.org',            # Mohd Saif          || 8808710561
        'alishaverma@edugorilla.org',         # Alisha Verma       || 9363450155
        'anushikasaxena@edugorilla.org',      # Anushika Saxsena   || 8881008559
        'amankumar@edugorilla.org',           # Aman Singh         || 9696398137
        'bhanupratap@edugorilla.org',         # Bhanu Pratap Singh || 8853263433
        'ritikdiwedi@edugorilla.org',         # Ritik Diwedi       || 8418914640
    )

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, user_name, user_email
            FROM eg_global_users
            WHERE access_level = $1;
            '''
        db_result_global_users = await connection.fetch(q, from_access_level)

        async with connection.transaction():
            for global_user in db_result_global_users:
                if global_user['user_email'] not in support_team_member_mails:
                    continue

                q = '''
                    UPDATE eg_global_users
                    SET access_level = $1
                    WHERE user_email = $2;
                    '''
                await connection.execute(q, to_access_level, global_user['user_email'])

                q = '''
                    DELETE FROM eg_global_login_session
                    WHERE user_id = $1;
                    '''
                await connection.execute(q, global_user['id'])

                print("Client access level successfully set 3 for %s" % global_user['user_name'])
            print("All support team members access level successfully set 3")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
