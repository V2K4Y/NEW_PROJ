import os, json
from dotenv import load_dotenv
from hashlib import sha256
import asyncpg, asyncio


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
 
MASTER_EMAIL = 'admin2@testseries.com'
NEW_MASTER_PASS = ''

def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]

async def main():
    if not MASTER_EMAIL or not NEW_MASTER_PASS:
        return print("Error: Please input MASTER_EMAIL and NEW_MASTER_PASS")
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
            # Retrieve additional users
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
            additional_users = json.loads(await connection.fetchval(q, 'additional_users'))

            # Update the master password in additional_users list
            for user in additional_users:
                if user["user_email"] == MASTER_EMAIL:
                    user["user_pass"] = NEW_MASTER_PASS
                    break

            async with connection.transaction():
                # Step 1: Update master password in `eg_general_configurations_data`
                q = '''
                    UPDATE eg_general_configurations_data
                    SET meta_value = $2
                    WHERE meta_key = $1;
                    '''
                await connection.execute(q, 'additional_users', json.dumps(additional_users))

                # Step 2: Hash password and update in client-specific user tables
                hashed_pass = hash_pass(NEW_MASTER_PASS)
                q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
                db_result_clients = await connection.fetch(q)

                for client in db_result_clients:
                    q = "UPDATE eg_%s_users SET user_pass = $2 WHERE user_email = $1" % client['id']
                    await connection.execute(q, MASTER_EMAIL, hashed_pass)

    print('>>> The master password has been updated successfully!')

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())