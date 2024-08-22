import os
import dotenv
import asyncio
import asyncpg

dotenv_path = os.path.join(os.path.dirname(__file__), "../../.env")
dotenv.load_dotenv(dotenv_path)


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
        async with connection.transaction():
            q = """
                ALTER TABLE eg_client_deals_for_post_sales
                ADD COLUMN is_app_delivered BOOLEAN,
                ADD COLUMN is_website_delivered BOOLEAN,
                ADD COLUMN is_notes_delivered BOOLEAN,
                DROP COLUMN is_delivered;
                """
            await connection.execute(q)
    print(">> Removed column is_delivered from eg_client_deals_for_post_sales")
    print(">> Added columns is_app_delivered, is_website_delivered, is_notes_delivered in eg_client_deals_for_post_sales")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
