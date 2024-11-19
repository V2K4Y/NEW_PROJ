"""
This utility generates a CSV file containing client details with the following columns:
    1. Client ID: A unique identifier for each client.
    2. Domain: The domain name associated with the client.

The generated CSV file serves as input for other scripts requiring a list of clients 
and their domains for further processing or analysis.
"""

import asyncio
import csv
import os

import asyncpg
from dotenv import load_dotenv

# Load environment variables
dotenv_path = os.path.join(os.path.dirname(__file__), "../../.env")
load_dotenv(dotenv_path)

# Database configuration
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
            SELECT id, domain
            FROM eg_whitelabel_clients
            ORDER BY ID;
            """
        db_result_clients = await connection.fetch(q)

    # Write the clients to a CSV
    with open("clients.csv", "w", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["id", "domain"])
        for row in db_result_clients:
            writer.writerow(row)

    print(">>> Data inserted successfully at %s" % os.path.abspath("clients.csv"))


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
