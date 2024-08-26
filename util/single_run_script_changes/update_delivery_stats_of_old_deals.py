import os
import asyncio
import asyncpg
from tornado.web import escape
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

    def getFlattenedJSON(get_all_under_ids=None):
        # Flatten the JSON to get the product details in a single level
        def recursivelyFlatten(flattened_json, obj):
            for key, value in obj.items():
                flattened_json[key] = value
                if "descendant" in value:
                    recursivelyFlatten(flattened_json, value["descendant"])

        flattened_json, post_sales_products = {}, None
        # Post Sales Automation products details
        with open("../../static/json/post_sales_products.json", "r", encoding="utf-8") as file:
            post_sales_products = escape.json_decode(file.read())
        if get_all_under_ids is not None:
            post_sales_products = {
                key: value
                for key, value in post_sales_products.items()
                if key in get_all_under_ids
            }

        recursivelyFlatten(flattened_json, post_sales_products)
        return flattened_json

    ######################################### Get flattened JSON of PSA products ###############################################

    # Create a flattened JSON of the products
    post_sales_products_json_flattended_path = ("../generate/post_sales_products_json_flattended.json")
    if not os.path.exists(post_sales_products_json_flattended_path):
        with open(post_sales_products_json_flattended_path, "w", encoding="utf-8") as file:
            file.write(escape.json_encode(getFlattenedJSON()))

    # Read the flattened JSON of the products
    with open(post_sales_products_json_flattended_path, "r", encoding="utf-8") as file:
        post_sales_products_json_flattended = escape.json_decode(file.read())

    ############################################################################################################################

    ######################################### Get categorization of PSA products ################################################

    post_sales_products_categorization_json = ("../generate/post_sales_products_categorization.json")
    if not os.path.exists(post_sales_products_categorization_json):
        # Create distribution of post sales products into 3 categories - website, app, notes
        notes_prod_ids = [
            "42",  # Study Notes (Content)
            "46",  # Questions (Content)
            "43",  # SSC Combo
            "44",  # Bank Combo
            "45",  # NDA Combo
        ]
        notes_prod_ids.extend(getFlattenedJSON(notes_prod_ids).keys())

        app_prod_ids = [
            "Android",  # Android Application
            "8",  # iOS Application
        ]

        website_prod_ids = [
            "Website",  # Website
        ]
        for prod_id in post_sales_products_json_flattended.keys():
            if prod_id not in notes_prod_ids and prod_id not in app_prod_ids:
                website_prod_ids.append(prod_id)

        final_json = {
            # These keys have a very strict significance (they are substring of the column names in the table "eg_client_deals_for_post_sales") and thus be very cagey while changing them.
            "notes": notes_prod_ids,
            "app": app_prod_ids,
            "website": website_prod_ids,
        }

        with open(post_sales_products_categorization_json, "w", encoding="utf-8") as file:
            file.write(escape.json_encode(final_json))

    with open(post_sales_products_categorization_json, "r", encoding="utf-8") as file:
        post_sales_products_categorization = escape.json_decode(file.read())

    #########################################################################################################################################

    # Get the deal data if the client deal ID is provided
    async with pool.acquire() as connection:
        q = """
            SELECT ID, deal_data
            FROM eg_client_deals_for_post_sales;
            """
        db_result_deal_data = await connection.fetch(q)
        if not db_result_deal_data:
            print("No deal data found in the database")
            return

        for deal_data in db_result_deal_data:
            print("Processing deal ID: %s" % deal_data["id"])
            deal_data_json = escape.json_decode(deal_data["deal_data"])

            # Check if sold_products is present but is empty then add the default deliverables under plan
            if "selected_plan_name" in deal_data_json and "sold_products" in deal_data_json and not deal_data_json["sold_products"]:
                deal_data_json["sold_products"] = {
                    "Website": {"price": 0, "is_delivered": False},
                    "Android": {"price": 0, "is_delivered": False},
                    "T+2": {"price": 0, "is_delivered": False},
                }

            optional_q, optional_q_vals = ['deal_data'], [escape.json_encode(deal_data_json)]
            # Update query for marking columns as False if products under those categories have been sold
            if any(prod_id_or_name in post_sales_products_categorization["notes"] for prod_id_or_name in deal_data_json["sold_products"]):
                optional_q.append("is_notes_delivered")
                optional_q_vals.append(False)
            if any(prod_id_or_name in post_sales_products_categorization["app"] for prod_id_or_name in deal_data_json["sold_products"]):
                optional_q.append("is_app_delivered")
                optional_q_vals.append(False)
            if any(prod_id_or_name in post_sales_products_categorization["website"] for prod_id_or_name in deal_data_json["sold_products"]):
                optional_q.append("is_website_delivered")
                optional_q_vals.append(False)

            async with connection.transaction():
                q = """
                    UPDATE eg_client_deals_for_post_sales
                    SET %s
                    WHERE ID = $1;
                    """ % (", ".join(["%s = $%d" % (col, i + 2) for i, col in enumerate(optional_q)]))
                await connection.execute(q, deal_data["id"], *optional_q_vals)
            print("Deal ID: %s updated" % deal_data["id"])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
