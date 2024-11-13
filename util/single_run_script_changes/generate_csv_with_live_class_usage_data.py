import asyncio
import csv
import os

import asyncpg
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "../../.env"))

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
    async with asyncpg.create_pool(PG_CONFIG["dsn"], min_size=1, max_size=1) as pool:
        async with pool.acquire() as connection:
            q = """
                SELECT WLC.ID, WLC.domain, COUNT(SLC.ID) AS scheduled_classes, COUNT(DISTINCT SCAD.attendee_user_id) / COUNT(SLC.ID) AS avg_attendees
                FROM eg_zoom_scheduled_live_classes AS SLC
                INNER JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                INNER JOIN eg_whitelabel_clients AS WLC ON WLC.ID = LCC.origin_wl_id
                WHERE NOW() - SLC.last_ping_from_host < INTERVAL '3 MONTH'
                GROUP BY WLC.ID
                ORDER BY scheduled_classes DESC;
                """
            db_result_live_class_usage_data = await connection.fetch(q)

    with open("live_class_usage_data.csv", "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["ID", "domain", "scheduled_classes", "avg_attendees"])
        writer.writerows(
            [
                record["id"],
                record["domain"],
                record["scheduled_classes"],
                record["avg_attendees"],
            ]
            for record in db_result_live_class_usage_data
        )

    print("CSV file generated successfully at %s" % os.path.abspath("live_class_usage_data.csv"))

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
    loop.close()
