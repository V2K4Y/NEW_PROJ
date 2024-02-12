import os
import asyncpg, asyncio
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), "../../.env")
load_dotenv(dotenv_path)


PG_CONFIG = {
    "user": os.getenv("DB_USER"),
    "pass": os.getenv("DB_PASS"),
    "host": os.getenv("DB_HOST"),
    "port": os.getenv("DB_PORT"),
    "database": os.getenv("DB_NAME"),
}
PG_CONFIG["dsn"] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG["user"],
    PG_CONFIG["pass"],
    PG_CONFIG["host"],
    PG_CONFIG["port"],
    PG_CONFIG["database"],
)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG["dsn"], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = """
            SELECT client_id
            FROM eg_whitelabel_client_features
            WHERE meta_key = 'signup_form_fields' AND meta_value ILIKE '%pincode%';
            """
        db_result_clients_with_pincode = await connection.fetch(q)

    for db_record in db_result_clients_with_pincode:
        curr_client_id = db_record["client_id"]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = """
                    UPDATE eg_%s_usermeta
                    SET meta_value = RIGHT(meta_value, 6)
                    WHERE meta_key = 'pincode' and meta_value ILIKE '__/__/______';
                    """ % curr_client_id
                await connection.execute(q)
            print("=>> Pincode data fixed for client:", curr_client_id)
    print("=>> Pincode data updated for all clients!")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
