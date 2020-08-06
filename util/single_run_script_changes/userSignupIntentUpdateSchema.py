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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')


    for wlc in wl_clients:
        # This is disabled by defualt because it will be invoked by the auto updare cron script, and we don't need to create schema after its first run.
        # Hence to prevent the duplicacy of the code we are carrying it out from here itself.
        if 0:
            # Update table schema
            print('>> Updating schema for client:', wlc['domain'])
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "ALTER TABLE eg_%s_users ADD COLUMN signup_l2_intent INTEGER REFERENCES eg_exams(ID);" % wlc['id']
                    await connection.execute(q)

        if 1:
            # Update intent value of existing users
            print('>> Updating user intent for client:', wlc['domain'])
            async with pool.acquire() as connection:
                q = "SELECT ID FROM eg_%s_users WHERE signup_l2_intent IS NULL;" % wlc['id']
                all_user_ids = await connection.fetch(q)
                all_user_ids = list(map(lambda user: user['id'], all_user_ids))

            batch_size, N = 2000, len(all_user_ids)
            for st_idx in range(0, N, batch_size):
                print('   | Progress: %s%%' % round((st_idx*100)/N, 2))
                async with pool.acquire() as connection:
                    # Get the signup L2 intent of current batch of users
                    curr_batch_user_ids = all_user_ids[st_idx : st_idx + batch_size]
                    q = '''
                        SELECT DISTINCT ON (UR.user_id)
                            UR.user_id, L4.exam_id AS l2_id
                        FROM eg_%s_user_report AS UR
                        INNER JOIN eg_tests AS L5 ON L5.ID = UR.test_id
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        WHERE UR.user_id = ANY($1::int[])
                        ORDER BY UR.user_id, UR.date_submitted
                        ''' % wlc['id']
                    user_exam_intent = await connection.fetch(q, curr_batch_user_ids)
                    user_exam_intent = list(map(lambda ui: (ui['l2_id'], ui['user_id']), user_exam_intent))

                    # Update the intents in database
                    async with connection.transaction():
                        q = "UPDATE eg_%s_users SET signup_l2_intent=$1 WHERE ID=$2;" % wlc['id']
                        await connection.executemany(q, user_exam_intent)
            print('   | Progress: 100%\n')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())