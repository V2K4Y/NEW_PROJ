import os
import json
import csv
import asyncio
import asyncpg
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'password': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'],
    PG_CONFIG['password'],
    PG_CONFIG['host'],
    PG_CONFIG['port'],
    PG_CONFIG['database']
)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        q = """
            SELECT EWC.id
            FROM eg_whitelabel_clients AS EWC
            WHERE NOT EXISTS (
                SELECT 1
                FROM eg_whitelabel_client_features EWCF
                WHERE EWCF.client_id = EWC.id
                AND EWCF.meta_key = 'ft_disable_portal'
            )
            ORDER BY EWC.id;
            """
        wl_clients = await connection.fetch(q)

        results = []

        for client in wl_clients:
            query_meta = """
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = 'ft_allow_homepage_customization';
                        """
            meta_value = await connection.fetchval(query_meta, client['id'])

            if not meta_value:
                continue  # skip if None

            try:
                parsed_value = json.loads(meta_value)
            except (json.JSONDecodeError, TypeError):
                continue  # skip invalid JSON or bad type

            if isinstance(parsed_value, list) and len(parsed_value) > 3:
                results.append({"client_id": client['id'], "meta_value": meta_value})

        if results:
            with open("clients_with_customization.csv", "w", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=["client_id", "meta_value"])
                writer.writeheader()
                writer.writerows(results)
        else: 
            print("No record")
    
    print("Fetching is done with result detail", results)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
