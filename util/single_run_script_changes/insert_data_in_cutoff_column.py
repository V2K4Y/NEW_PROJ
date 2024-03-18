import os
import asyncpg, asyncio
from dotenv import load_dotenv
import csv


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

    cutoff_data_for_executemany = []
    with open("cutoffs_for_exams.csv", "r") as csv_file:
        csv_reader = csv.DictReader(csv_file, delimiter=",")

        for row in csv_reader:
            cutoff_data_for_executemany.append((float(row["cutoff"]), int(row["l3_id"])))

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = """
                UPDATE eg_l3_tag_name_mapping
                SET cutoff = $1
                WHERE l3_id = $2;
                """
            await connection.executemany(q, cutoff_data_for_executemany)
    print("=>> Data in cutoff coulumn updated!")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
