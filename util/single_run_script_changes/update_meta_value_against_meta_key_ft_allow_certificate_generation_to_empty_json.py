import asyncio
import os

import asyncpg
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
        async with connection.transaction():
            q = """
                UPDATE eg_whitelabel_client_features
                SET meta_value = '{}'
                WHERE meta_key = 'ft_allow_certificate_generation' AND meta_value = '1';
                """
            await connection.execute(q)
            print(">>> Updated ft_allow_certificate_generation to {}")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
