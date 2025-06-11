import os, hashlib, asyncio, threading, json
from collections import OrderedDict
from uuid import uuid4
from datetime import datetime, timezone, timedelta
from base64 import b64decode, b64encode
# from .generate_jwt_token import getWebApiJWTToken
import jwt, aiohttp,asyncpg
import logging
from dotenv import load_dotenv
with open("util/single_run_script_changes/AuthKey_3L5QR48589.p8", "rb") as f:
    key_data = b64encode(f.read()).decode('utf-8')
APPLE_APPSTORE_ADMIN_ACCOUNT_CONFIG = {
    "app_store_connect_api_key_id": "3L5QR48589",
    # Below key holds the base64 encoded version of the binary data of secret file. Its done to follow the same convention as used in "shaman"
    "app_store_connect_api_key_data": key_data,
    "issuer_id": "7b88dc06-4e91-4826-b9c5-9dc63138483a"
}

def getWebApiJWTToken():
    # Have token with 5 minutes expiry for security
    datetime_utc_current = datetime.utcnow().replace(tzinfo=timezone.utc)
    datetime_utc_expiry = datetime_utc_current + timedelta(minutes=15)
    # Create token and return
    header = {
        "kid": APPLE_APPSTORE_ADMIN_ACCOUNT_CONFIG['app_store_connect_api_key_id']
    }
    payload = {
        "iss": APPLE_APPSTORE_ADMIN_ACCOUNT_CONFIG['issuer_id'],
        "exp": int(datetime_utc_expiry.timestamp()),
        "bid": "com.gibbon.stgtestseries",
        "aud": "appstoreconnect-v1"
    }
    jwt_token = jwt.encode(payload, b64decode(
        APPLE_APPSTORE_ADMIN_ACCOUNT_CONFIG['app_store_connect_api_key_data']), algorithm='ES256', headers=header)
    # Due to "JWT" library version change, we ensure byte check for safety
    if isinstance(jwt_token, bytes):
        jwt_token = jwt_token.decode('utf-8')
    return jwt_token
# Configure logging
logging.basicConfig(
    # Set default logging level
    level=logging.INFO,
    # Format of logs
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("inapp_purchase.log")  
    ]
)

#connection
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

# APPLE_INAPP_REVIEW_SCREENSHOT =os.path.join(os.path.dirname(__file__), '../../../static\images\inapp-purchase-review-screenshot.png')
APPLE_INAPP_REVIEW_SCREENSHOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', 'static', 'images', 'inapp-purchase-review-screenshot.png')
)

######################### IAP IDS MAPPING MANAGER ###############################
async def dumpDBCreatedIAPs():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT product_iap_id, price::FLOAT FROM eg_apple_inapp_purchase_products;"
        db_result_rows = await connection.fetch(q)

    ids_value_mapping = dict()
    for db_row in db_result_rows:
        ids_value_mapping[db_row['product_iap_id']] = db_row['price']
    with open(IAP_ID_VALUE_MAPPING_FILE_PATH, 'w', encoding='utf-8') as f:
        f.write(json.dumps(ids_value_mapping))
    return ids_value_mapping

IAP_ID_VALUE_MAPPING_FILE_PATH, IAP_IDS_VALUE_MAPPING = "local_dumped_ids_value_mapping.json", dict()
SWITCH_TO_NEW_PACKAGE_NAME, IAP_IDS_VALUE_MAPPING_LOCK = True, threading.Lock()

def addIAPIDValueMapping(inapp_product_id, inapp_product_price):
    global IAP_IDS_VALUE_MAPPING_LOCK, IAP_IDS_VALUE_MAPPING
    with IAP_IDS_VALUE_MAPPING_LOCK:
        IAP_IDS_VALUE_MAPPING[inapp_product_id] = inapp_product_price
        with open(IAP_ID_VALUE_MAPPING_FILE_PATH, 'w', encoding='utf-8') as f:
            f.write(json.dumps(IAP_IDS_VALUE_MAPPING))

##################################################################################


# Below values taken from function "getAppleTierClosestValue" of file "settings.py" defined in project "shaman"
APPLE_PRICE_TIERS = {
    'IND': [9, 29, 89, 89, 179, 179, 269, 269, 349, 349, 449, 449, 549, 599, 699, 799, 899, 999, 1099, 1199, 1249, 1299, 1399, 1499, 1599, 1699, 1799, 1899, 1949, 1999, 2099, 2199, 2299, 2399, 2499, 2599, 2699, 2749, 2799, 2899, 2999, 3099, 3199, 3249, 3299, 3399, 3499, 3599, 3699, 3799, 3899, 3999, 4099, 4199, 4299, 4399, 4499, 4999, 5200, 5500, 5900, 6500, 6900, 7500, 7900, 8500, 8900, 9900, 10500, 10900, 11900, 12500, 12900, 13900, 14900, 15500, 15900, 16900, 17900, 18900, 19900, 20900, 21500, 21900, 27900, 29900, 34900, 39900, 44900, 54900, 59900, 69900, 79900, 89900],
    'USA': [0.29, 2.99, 5, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 150, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 190, 192.99, 195.99, 198.99, 200, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 250, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 290, 294.99, 299.99, 300, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 350, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 390, 394.99, 399.99, 400, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 450, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 490, 494.99, 499.99, 500, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 590, 599.99, 600, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 690, 699.99, 700, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 790, 799.99, 800, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 890, 899.99, 900, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 990, 999.99, 1000],
    'GBR': [0.29, 2.99, 5, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 150, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 190, 192.99, 195.99, 198.99, 200, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 250, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 290, 294.99, 299.99, 300, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 390, 394.99, 399.99, 400, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 490, 494.99, 499.99, 500, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 590, 599.99, 600, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 690, 699.99, 700, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 790, 799.99, 800, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 890, 899.99, 900, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 990, 999.99, 1000, 1099.99, 1199.99],
    'ARE': [0.99, 3.99, 7.99, 10, 12.99, 15, 17.99, 20, 22.99, 25, 27.99, 30, 32.99, 35, 37.99, 40, 42.99, 45, 47.99, 50, 52.99, 55, 57.99, 60, 62.99, 65, 67.99, 70, 72.99, 75, 77.99, 80, 82.99, 85, 87.99, 90, 92.99, 95, 97.99, 100, 102.99, 105.99, 108.99, 111.99, 114.99, 117.99, 120.99, 123.99, 126.99, 128.99, 131.99, 134.99, 137.99, 140.99, 143.99, 146.99, 149.99, 152.99, 155.99, 158.99, 161.99, 164.99, 167.99, 170.99, 173.99, 176.99, 179.99, 182.99, 185.99, 188.99, 192.99, 195.99, 198.99, 204.99, 209.99, 214.99, 219.99, 224.99, 229.99, 234.99, 239.99, 244.99, 249.99, 254.99, 259.99, 264.99, 269.99, 274.99, 279.99, 284.99, 289.99, 294.99, 299.99, 304.99, 309.99, 314.99, 319.99, 324.99, 329.99, 334.99, 339.99, 344.99, 349.99, 354.99, 359.99, 364.99, 369.99, 374.99, 379.99, 384.99, 389.99, 394.99, 399.99, 404.99, 409.99, 414.99, 419.99, 424.99, 429.99, 434.99, 439.99, 444.99, 449.99, 454.99, 459.99, 464.99, 469.99, 474.99, 479.99, 484.99, 489.99, 494.99, 499.99, 509.99, 519.99, 529.99, 539.99, 549.99, 559.99, 569.99, 579.99, 589.99, 599.99, 609.99, 619.99, 629.99, 639.99, 649.99, 659.99, 669.99, 679.99, 689.99, 699.99, 709.99, 719.99, 729.99, 739.99, 749.99, 759.99, 769.99, 779.99, 789.99, 799.99, 809.99, 819.99, 829.99, 839.99, 849.99, 859.99, 869.99, 879.99, 889.99, 899.99, 909.99, 919.99, 929.99, 939.99, 949.99, 959.99, 969.99, 979.99, 989.99, 999.99, 1009.99, 1019.99, 1029.99, 1039.99, 1049.99, 1059.99, 1069.99, 1079.99, 1089.99, 1099.99, 1109.99, 1119.99, 1129.99, 1139.99, 1149.99, 1159.99, 1169.99, 1179.99, 1189.99, 1199.99, 1209.99, 1219.99, 1229.99, 1239.99, 1249.99, 1259.99, 1269.99, 1279.99, 1289.99, 1299.99, 1309.99, 1319.99, 1329.99, 1339.99, 1349.99, 1359.99, 1369.99, 1379.99, 1389.99, 1399.99, 1409.99, 1419.99, 1429.99, 1439.99, 1449.99, 1459.99, 1469.99, 1479.99, 1489.99, 1499.99, 1509.99, 1519.99, 1529.99, 1539.99, 1549.99, 1559.99, 1569.99, 1579.99, 1589.99, 1599.99, 1609.99, 1619.99, 1629.99, 1639.99, 1649.99, 1659.99, 1669.99, 1679.99, 1689.99, 1699.99, 1709.99, 1719.99, 1729.99, 1739.99, 1749.99, 1759.99, 1769.99, 1779.99, 1789.99, 1799.99, 1809.99, 1819.99, 1829.99, 1839.99, 1849.99, 1859.99, 1869.99, 1879.99, 1889.99, 1899.99, 1909.99, 1919.99, 1929.99, 1939.99, 1949.99, 1959.99, 1969.99, 1979.99, 1989.99, 1999.99, 2049.99, 2099.99, 2149.99, 2199.99, 2249.99, 2299.99, 2349.99, 2399.99, 2449.99, 2499.99, 2549.99, 2599.99, 2649.99, 2699.99, 2749.99, 2799.99, 2849.99, 2899.99, 2949.99, 2999.99, 3049.99, 3099.99, 3149.99, 3199.99, 3249.99, 3299.99, 3349.99, 3399.99, 3449.99, 3499.99, 3549.99, 3599.99, 3649.99, 3699.99, 3749.99, 3799.99, 3849.99, 3899.99, 3949.99, 3999.99]
}


def getPackageSuffixFromPrice(country_code, price):
    if SWITCH_TO_NEW_PACKAGE_NAME:
        index = APPLE_PRICE_TIERS[country_code].index(price)
        if index >= 702:
            # Logic behind 702: 26*26 (2 character permutations) + 26 (1 character permutation)
            raise Exception("The time has come to imporve the function to handle 3 character index translations")
        if index >= 26:
            return chr(64 + int((index/26))) + chr(65 + index%26)
        else:
            return chr(65 + index)
    else:
        return price


######################### INPROCESS IAP MANAGER ###############################

INPROCESS_IAP_PRODUCTS, INPROCESS_IAP_LOCK = [], threading.Lock()

def addToInProcessIAP(inapp_product_id):
    global INPROCESS_IAP_PRODUCTS
    with INPROCESS_IAP_LOCK:
        INPROCESS_IAP_PRODUCTS.append(inapp_product_id)

def removeInProcessIAP(inapp_product_id):
    global INPROCESS_IAP_PRODUCTS
    with INPROCESS_IAP_LOCK:
        INPROCESS_IAP_PRODUCTS.remove(inapp_product_id)

async def deleteInProcessIAPProducts():
    logging.error('Deleting in-process IAPs due to error. Count: %s', len(INPROCESS_IAP_PRODUCTS))
    jwt_token = getWebApiJWTToken()
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        for inapp_product_id in INPROCESS_IAP_PRODUCTS:
            logging.info('Deleting: %s', inapp_product_id)
            url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases/%s" % inapp_product_id
            async with session.delete(url, headers=req_headers) as _:
                pass

###############################################################################


async def recreateIAPLocalizationDueToRejection(jwt_token, inapp_id, territory_code,IAP_IDS_VALUE_MAPPING):
    req_headers = {
        'Authorization': 'Bearer %s' % jwt_token
    }
    async with aiohttp.ClientSession() as session:
        # Get existing localization
        url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases/%s/inAppPurchaseLocalizations" % inapp_id
        async with session.get(url, headers=req_headers) as resp:
            # Currently we create only 1 localization and hence accessing index 0 directly
            existing_localization_ds  = (await resp.json())['data'][0]
            logging.info("Existing localization ID: %s", existing_localization_ds['id'])
        # Create new localization with same details in different locale, so that original can be deleted.
        # We opted for the approach of deleting and creating new one, because the rejected localization was giving error on editing.
        new_locallization_name = "en-GB"
        if existing_localization_ds['attributes']['locale'] == "en-GB":
            # If it was already in "en-GB" we change that to "en-US". This normally happens when we are fixing an IAP that was already rejected ones.
            new_locallization_name = "en-US"

        logging.info('Creating new localization in "%s" locale', new_locallization_name)
        if not SWITCH_TO_NEW_PACKAGE_NAME:
            price_string = existing_localization_ds['attributes']['name'].split('-')[-1].strip()
            price_datatype_rectified = int(price_string) if price_string.isdigit() else float(price_string)
        else:
            price_float = IAP_IDS_VALUE_MAPPING[inapp_id]
            if isinstance(price_float, float):
                price_datatype_rectified = int(price_float) if price_float.is_integer() else price_float
            elif isinstance(price_float, int):
                price_datatype_rectified = price_float
            else:
                raise Exception

        await updateLocalization(jwt_token, inapp_id, getPackageSuffixFromPrice(territory_code, price_datatype_rectified), new_locallization_name)
        # Delete old localization
        logging.info('Deleting old localization in "%s" locale', existing_localization_ds['attributes']['locale'])
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseLocalizations/%s" % existing_localization_ds['id']
        async with session.delete(url, headers=req_headers) as _:
            pass


async def getAlreadyCreatedIAPs(ios_app_id, name_brand, territory_code,IAP_IDS_VALUE_MAPPING,pool):
    # Query app store to gather data of already created IAPs
    iap_status_product_mapping, is_any_iap_live = OrderedDict(), False
    jwt_token = getWebApiJWTToken()
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v1/apps/%s/inAppPurchasesV2?limit=200" % str(ios_app_id)
        while True:
            async with session.get(url, headers=req_headers) as resp:
                resp_json = await resp.json()
                # Read data from API
                for data in resp_json['data']:
                    
                    if not SWITCH_TO_NEW_PACKAGE_NAME:
                        name = data['attributes']['name']
                        # Extract the price from name
                        if 0:
                            price_string = name.split('-')[-1].strip()
                            # Convert the price into either int/float depending on the value and add to "existing_product_prices"
                            price_datatype_rectified = int(price_string) if price_string.isdigit() else float(price_string)
                        else:
                            price_datatype_rectified = 100
                    else:
                        price_float = IAP_IDS_VALUE_MAPPING[data['id']]
                        if isinstance(price_float, float):
                            price_datatype_rectified = int(price_float) if price_float.is_integer() else price_float
                        elif isinstance(price_float, int):
                            price_datatype_rectified = price_float
                        else:
                            raise Exception
                    if data['attributes']['state'] not in iap_status_product_mapping:
                        iap_status_product_mapping[data['attributes']['state']] = []
                    iap_status_product_mapping[data['attributes']['state']].append({
                        'iap_id': data['id'],
                        'iap_price': price_datatype_rectified
                    })
                # Check if more iterations are needed
                next_url = resp_json['links'].get('next')
                if next_url is not None:
                    url = next_url
                else:
                    break

    # Rename "DEVELOPER_ACTION_NEEDED" packages
    if iap_status_product_mapping.get('DEVELOPER_ACTION_NEEDED') is not None:
        rename_sql_queries = []
        for product_ds in iap_status_product_mapping['DEVELOPER_ACTION_NEEDED']:
            url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases/%s" % product_ds['iap_id']
            payload = {
                "data": {
                    "id": product_ds['iap_id'],
                    "type": "inAppPurchases",
                    "attributes": {
                        "name": "%s Package - %s" % (name_brand, getPackageSuffixFromPrice('IND', product_ds['iap_price'])),
                    }
                }
            }
            logging.info("Renaming package to: %s", payload['data']['attributes']['name'])
            async with aiohttp.ClientSession() as session:
                async with session.patch(url, headers=req_headers, json=payload) as resp:
                    if resp.status != 200:
                        error_state = (await resp.json())['errors']
                        logging.error('Error: %s (%s)', error_state[0]['status'], error_state[0]['code'])
                        raise Exception
                    else:
                        # Update localization because name is present in the localization as well.
                        await recreateIAPLocalizationDueToRejection(jwt_token, product_ds['iap_id'], territory_code,IAP_IDS_VALUE_MAPPING)
                        await createReviewSubmission(jwt_token, product_ds['iap_id'], None)
                        async with pool.acquire() as connection:
                            async with connection.transaction():
                                q = "UPDATE eg_apple_inapp_purchase_products SET product_iap_name = '%s' WHERE product_iap_id = '%s';" % (payload['data']['attributes']['name'], product_ds['iap_id'])
                                await connection.execute(q)

    # Check if any of the create IAP is live. Based on this we will decide whether to mark a newly created IAP for review or not.
    is_any_iap_live = iap_status_product_mapping.get('APPROVED') is not None
    existing_created_prices = set()
    for status_array in iap_status_product_mapping.values():
        for iap_ds in status_array:
            existing_created_prices.add(iap_ds['iap_price'])
    return existing_created_prices, is_any_iap_live


async def getBundleDetailsFromAppID(ios_app_id,server_base_url,display_name,pool):  
    # Query App store for getting bundle-id from "ios_app_id"
    logging.info('Querying AppStore to get iOS app details from App ID: %s', ios_app_id)
    async with pool.acquire() as connection:
        q = "SELECT id FROM eg_whitelabel_clients WHERE domain = $1;"
        origin_wl_id=await connection.fetchval(q, server_base_url)
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % getWebApiJWTToken()
        }
        url = "https://api.appstoreconnect.apple.com/v1/apps/%s" % ios_app_id
        async with session.get(url, headers=req_headers) as resp:
            bundle_id = (await resp.json())['data']['attributes']['bundleId']
            logging.info('Bundle ID: %s', bundle_id)
    current_bundle_details = {
        'bundle_id': bundle_id,
        'server_base_url': server_base_url,
        'display_name': display_name,
        'origin_wl_id': origin_wl_id
    }
    return current_bundle_details


def appendIAPQueryToDumpedSQL(ios_app_id, sql_insert_query):
    sql_queries_dump_file = 'all_sql_insert_queries - %s.txt' % ios_app_id
    with open(sql_queries_dump_file, 'a', encoding='utf-8') as f:
        f.write(sql_insert_query+"\n")


async def generateBaseInAppProduct(ios_app_id, jwt_token, name_brand, package_suffix):
    # Create basic InApp Product. Importance of "basic" is to imply that there are many details which are missing and will be filled in subsequent steps.
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases"
        payload = {
            "data": {
                "type": "inAppPurchases",
                "attributes": {
                        "name": "%s Package - %s" % (name_brand, package_suffix),
                        "productId": uuid4().hex,
                        "inAppPurchaseType": "CONSUMABLE"
                },
                "relationships": {
                    "app": {
                        "data": {
                            "type": "apps",
                            "id": ios_app_id
                        }
                    }
                }
            }
        }
        async with session.post(url, headers=req_headers, json=payload) as _:
            resp_inapp_data = (await _.json())['data']
        return resp_inapp_data['id'], resp_inapp_data['attributes']['productId'], resp_inapp_data['attributes']['name']


async def getPricePointIdUsingPrice(jwt_token, country_code, inapp_product_id, inapp_product_price, verbose=False):
    # Retrieve the price point id of the provided price for the "inapp_product_id"
    price_point_id = None
    req_headers = {
        'Authorization': 'Bearer %s' % jwt_token
    }
    url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases/%s/pricePoints?filter[territory]=%s&limit=200" % (inapp_product_id, country_code)
    async with aiohttp.ClientSession() as session:
        # There are many price points available for the created product and there wasn't any filter available in apple API based on price.
        # Hence we need to keep iterating on all pages until we find the correct price point.
        # Also to prevent from any corner case of infinite loop, we are defining an upper limit for the max iterations as well.
        max_iteration_count = 50
        for _ in range(max_iteration_count):
            async with session.get(url, headers=req_headers) as resp:
                price_points_resp_json = await resp.json()
                for price_point_ds in price_points_resp_json['data']:
                    if verbose: logging.info('%s', price_point_ds['attributes']['customerPrice'])
                    if float(price_point_ds['attributes']['customerPrice']) == inapp_product_price:
                        price_point_id = price_point_ds['id']
                        break
                if price_point_id is not None:
                    break
                else:
                    # If price point couldn't be retrieved in this page, then we check if next page is available in response.
                    # If its available then we get the request data of next page, otherwise we conclude that the current page is the last page and break out of the loop.
                    next_url = price_points_resp_json['links'].get('next')
                    if next_url is not None:
                        url = next_url
                    else:
                        break
    return price_point_id


async def updatePricePoint(jwt_token, country_code, inapp_product_id, price_point_id):
    # Update the price of the created product using the "price_point_id"
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchasePriceSchedules"
        payload = {
            "data": {
                "type": "inAppPurchasePriceSchedules",
                "relationships": {
                    "baseTerritory": {
                        "data": {
                            "id": country_code,
                            "type": "territories"
                        }
                    },
                    "inAppPurchase": {
                        "data": {
                            "type": "inAppPurchases",
                            "id": inapp_product_id
                        }
                    },
                    "manualPrices": {
                        "data": [
                            {
                                "type": "inAppPurchasePrices",
                                "id": "${price1}"
                            }
                        ]
                    }
                }
            },
            "included": [
                {
                    "type": "inAppPurchasePrices",
                    "id": "${price1}",
                    "relationships": {
                        "inAppPurchasePricePoint": {
                            "data": {
                                "type": "inAppPurchasePricePoints",
                                "id": price_point_id
                            }
                        },
                        "inAppPurchaseV2": {
                            "data": {
                                "type": "inAppPurchases",
                                "id": inapp_product_id
                            }
                        }
                    }
                }
            ]
        }
        async with session.post(url, headers=req_headers, json=payload) as _:
            pass


async def updateLocalization(jwt_token, inapp_product_id, package_suffix, locale="en-US"):
    # Add localization to better communicate the idea of the package. Otherwise apple tends to reject the app.
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseLocalizations"
        payload = {
            "data": {
                "type": "inAppPurchaseLocalizations",
                "relationships": {
                    "inAppPurchaseV2": {
                        "data": {
                            "type": "inAppPurchases",
                            "id": inapp_product_id
                        }
                    }
                },
                "attributes": {
                    "locale": locale,
                    "name": "Package - %s" % package_suffix,
                    "description": "Consumable package with limited validity."
                }
            }
        }
        async with session.post(url, headers=req_headers, json=payload) as _:
            pass


async def updateAvailability(jwt_token, inapp_product_id):
    # Add the territories in which the given the "inapp_product_id" will be available.
    async with aiohttp.ClientSession() as session:
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseAvailabilities"
        payload = {
            "data": {
                "type": "inAppPurchaseAvailabilities",
                "relationships": {
                    "availableTerritories": {
                        # The below array was taken out from browser's developer console when the option to make the product available in all countroes was choosen from UI.
                        "data": [
                            {
                                "type": "territories",
                                "id": "AFG"
                            },
                            {
                                "type": "territories",
                                "id": "AGO"
                            },
                            {
                                "type": "territories",
                                "id": "AIA"
                            },
                            {
                                "type": "territories",
                                "id": "ALB"
                            },
                            {
                                "type": "territories",
                                "id": "ARE"
                            },
                            {
                                "type": "territories",
                                "id": "ARG"
                            },
                            {
                                "type": "territories",
                                "id": "ARM"
                            },
                            {
                                "type": "territories",
                                "id": "ATG"
                            },
                            {
                                "type": "territories",
                                "id": "AUS"
                            },
                            {
                                "type": "territories",
                                "id": "AUT"
                            },
                            {
                                "type": "territories",
                                "id": "AZE"
                            },
                            {
                                "type": "territories",
                                "id": "BEL"
                            },
                            {
                                "type": "territories",
                                "id": "BEN"
                            },
                            {
                                "type": "territories",
                                "id": "BFA"
                            },
                            {
                                "type": "territories",
                                "id": "BGR"
                            },
                            {
                                "type": "territories",
                                "id": "BHR"
                            },
                            {
                                "type": "territories",
                                "id": "BHS"
                            },
                            {
                                "type": "territories",
                                "id": "BIH"
                            },
                            {
                                "type": "territories",
                                "id": "BLR"
                            },
                            {
                                "type": "territories",
                                "id": "BLZ"
                            },
                            {
                                "type": "territories",
                                "id": "BMU"
                            },
                            {
                                "type": "territories",
                                "id": "BOL"
                            },
                            {
                                "type": "territories",
                                "id": "BRA"
                            },
                            {
                                "type": "territories",
                                "id": "BRB"
                            },
                            {
                                "type": "territories",
                                "id": "BRN"
                            },
                            {
                                "type": "territories",
                                "id": "BTN"
                            },
                            {
                                "type": "territories",
                                "id": "BWA"
                            },
                            {
                                "type": "territories",
                                "id": "CAN"
                            },
                            {
                                "type": "territories",
                                "id": "CHE"
                            },
                            {
                                "type": "territories",
                                "id": "CHL"
                            },
                            {
                                "type": "territories",
                                "id": "CHN"
                            },
                            {
                                "type": "territories",
                                "id": "CIV"
                            },
                            {
                                "type": "territories",
                                "id": "CMR"
                            },
                            {
                                "type": "territories",
                                "id": "COD"
                            },
                            {
                                "type": "territories",
                                "id": "COG"
                            },
                            {
                                "type": "territories",
                                "id": "COL"
                            },
                            {
                                "type": "territories",
                                "id": "CPV"
                            },
                            {
                                "type": "territories",
                                "id": "CRI"
                            },
                            {
                                "type": "territories",
                                "id": "CYM"
                            },
                            {
                                "type": "territories",
                                "id": "CYP"
                            },
                            {
                                "type": "territories",
                                "id": "CZE"
                            },
                            {
                                "type": "territories",
                                "id": "DEU"
                            },
                            {
                                "type": "territories",
                                "id": "DMA"
                            },
                            {
                                "type": "territories",
                                "id": "DNK"
                            },
                            {
                                "type": "territories",
                                "id": "DOM"
                            },
                            {
                                "type": "territories",
                                "id": "DZA"
                            },
                            {
                                "type": "territories",
                                "id": "ECU"
                            },
                            {
                                "type": "territories",
                                "id": "EGY"
                            },
                            {
                                "type": "territories",
                                "id": "ESP"
                            },
                            {
                                "type": "territories",
                                "id": "EST"
                            },
                            {
                                "type": "territories",
                                "id": "FIN"
                            },
                            {
                                "type": "territories",
                                "id": "FJI"
                            },
                            {
                                "type": "territories",
                                "id": "FRA"
                            },
                            {
                                "type": "territories",
                                "id": "FSM"
                            },
                            {
                                "type": "territories",
                                "id": "GAB"
                            },
                            {
                                "type": "territories",
                                "id": "GBR"
                            },
                            {
                                "type": "territories",
                                "id": "GEO"
                            },
                            {
                                "type": "territories",
                                "id": "GHA"
                            },
                            {
                                "type": "territories",
                                "id": "GMB"
                            },
                            {
                                "type": "territories",
                                "id": "GNB"
                            },
                            {
                                "type": "territories",
                                "id": "GRC"
                            },
                            {
                                "type": "territories",
                                "id": "GRD"
                            },
                            {
                                "type": "territories",
                                "id": "GTM"
                            },
                            {
                                "type": "territories",
                                "id": "GUY"
                            },
                            {
                                "type": "territories",
                                "id": "HKG"
                            },
                            {
                                "type": "territories",
                                "id": "HND"
                            },
                            {
                                "type": "territories",
                                "id": "HRV"
                            },
                            {
                                "type": "territories",
                                "id": "HUN"
                            },
                            {
                                "type": "territories",
                                "id": "IDN"
                            },
                            {
                                "type": "territories",
                                "id": "IND"
                            },
                            {
                                "type": "territories",
                                "id": "IRL"
                            },
                            {
                                "type": "territories",
                                "id": "IRQ"
                            },
                            {
                                "type": "territories",
                                "id": "ISL"
                            },
                            {
                                "type": "territories",
                                "id": "ISR"
                            },
                            {
                                "type": "territories",
                                "id": "ITA"
                            },
                            {
                                "type": "territories",
                                "id": "JAM"
                            },
                            {
                                "type": "territories",
                                "id": "JOR"
                            },
                            {
                                "type": "territories",
                                "id": "JPN"
                            },
                            {
                                "type": "territories",
                                "id": "KAZ"
                            },
                            {
                                "type": "territories",
                                "id": "KEN"
                            },
                            {
                                "type": "territories",
                                "id": "KGZ"
                            },
                            {
                                "type": "territories",
                                "id": "KHM"
                            },
                            {
                                "type": "territories",
                                "id": "KNA"
                            },
                            {
                                "type": "territories",
                                "id": "KOR"
                            },
                            {
                                "type": "territories",
                                "id": "KWT"
                            },
                            {
                                "type": "territories",
                                "id": "LAO"
                            },
                            {
                                "type": "territories",
                                "id": "LBN"
                            },
                            {
                                "type": "territories",
                                "id": "LBR"
                            },
                            {
                                "type": "territories",
                                "id": "LBY"
                            },
                            {
                                "type": "territories",
                                "id": "LCA"
                            },
                            {
                                "type": "territories",
                                "id": "LKA"
                            },
                            {
                                "type": "territories",
                                "id": "LTU"
                            },
                            {
                                "type": "territories",
                                "id": "LUX"
                            },
                            {
                                "type": "territories",
                                "id": "LVA"
                            },
                            {
                                "type": "territories",
                                "id": "MAC"
                            },
                            {
                                "type": "territories",
                                "id": "MAR"
                            },
                            {
                                "type": "territories",
                                "id": "MDA"
                            },
                            {
                                "type": "territories",
                                "id": "MDG"
                            },
                            {
                                "type": "territories",
                                "id": "MDV"
                            },
                            {
                                "type": "territories",
                                "id": "MEX"
                            },
                            {
                                "type": "territories",
                                "id": "MKD"
                            },
                            {
                                "type": "territories",
                                "id": "MLI"
                            },
                            {
                                "type": "territories",
                                "id": "MLT"
                            },
                            {
                                "type": "territories",
                                "id": "MMR"
                            },
                            {
                                "type": "territories",
                                "id": "MNE"
                            },
                            {
                                "type": "territories",
                                "id": "MNG"
                            },
                            {
                                "type": "territories",
                                "id": "MOZ"
                            },
                            {
                                "type": "territories",
                                "id": "MRT"
                            },
                            {
                                "type": "territories",
                                "id": "MSR"
                            },
                            {
                                "type": "territories",
                                "id": "MUS"
                            },
                            {
                                "type": "territories",
                                "id": "MWI"
                            },
                            {
                                "type": "territories",
                                "id": "MYS"
                            },
                            {
                                "type": "territories",
                                "id": "NAM"
                            },
                            {
                                "type": "territories",
                                "id": "NER"
                            },
                            {
                                "type": "territories",
                                "id": "NGA"
                            },
                            {
                                "type": "territories",
                                "id": "NIC"
                            },
                            {
                                "type": "territories",
                                "id": "NLD"
                            },
                            {
                                "type": "territories",
                                "id": "NOR"
                            },
                            {
                                "type": "territories",
                                "id": "NPL"
                            },
                            {
                                "type": "territories",
                                "id": "NRU"
                            },
                            {
                                "type": "territories",
                                "id": "NZL"
                            },
                            {
                                "type": "territories",
                                "id": "OMN"
                            },
                            {
                                "type": "territories",
                                "id": "PAK"
                            },
                            {
                                "type": "territories",
                                "id": "PAN"
                            },
                            {
                                "type": "territories",
                                "id": "PER"
                            },
                            {
                                "type": "territories",
                                "id": "PHL"
                            },
                            {
                                "type": "territories",
                                "id": "PLW"
                            },
                            {
                                "type": "territories",
                                "id": "PNG"
                            },
                            {
                                "type": "territories",
                                "id": "POL"
                            },
                            {
                                "type": "territories",
                                "id": "PRT"
                            },
                            {
                                "type": "territories",
                                "id": "PRY"
                            },
                            {
                                "type": "territories",
                                "id": "QAT"
                            },
                            {
                                "type": "territories",
                                "id": "ROU"
                            },
                            {
                                "type": "territories",
                                "id": "RUS"
                            },
                            {
                                "type": "territories",
                                "id": "RWA"
                            },
                            {
                                "type": "territories",
                                "id": "SAU"
                            },
                            {
                                "type": "territories",
                                "id": "SEN"
                            },
                            {
                                "type": "territories",
                                "id": "SGP"
                            },
                            {
                                "type": "territories",
                                "id": "SLB"
                            },
                            {
                                "type": "territories",
                                "id": "SLE"
                            },
                            {
                                "type": "territories",
                                "id": "SLV"
                            },
                            {
                                "type": "territories",
                                "id": "SRB"
                            },
                            {
                                "type": "territories",
                                "id": "STP"
                            },
                            {
                                "type": "territories",
                                "id": "SUR"
                            },
                            {
                                "type": "territories",
                                "id": "SVK"
                            },
                            {
                                "type": "territories",
                                "id": "SVN"
                            },
                            {
                                "type": "territories",
                                "id": "SWE"
                            },
                            {
                                "type": "territories",
                                "id": "SWZ"
                            },
                            {
                                "type": "territories",
                                "id": "SYC"
                            },
                            {
                                "type": "territories",
                                "id": "TCA"
                            },
                            {
                                "type": "territories",
                                "id": "TCD"
                            },
                            {
                                "type": "territories",
                                "id": "THA"
                            },
                            {
                                "type": "territories",
                                "id": "TJK"
                            },
                            {
                                "type": "territories",
                                "id": "TKM"
                            },
                            {
                                "type": "territories",
                                "id": "TON"
                            },
                            {
                                "type": "territories",
                                "id": "TTO"
                            },
                            {
                                "type": "territories",
                                "id": "TUN"
                            },
                            {
                                "type": "territories",
                                "id": "TUR"
                            },
                            {
                                "type": "territories",
                                "id": "TWN"
                            },
                            {
                                "type": "territories",
                                "id": "TZA"
                            },
                            {
                                "type": "territories",
                                "id": "UGA"
                            },
                            {
                                "type": "territories",
                                "id": "UKR"
                            },
                            {
                                "type": "territories",
                                "id": "URY"
                            },
                            {
                                "type": "territories",
                                "id": "USA"
                            },
                            {
                                "type": "territories",
                                "id": "UZB"
                            },
                            {
                                "type": "territories",
                                "id": "VCT"
                            },
                            {
                                "type": "territories",
                                "id": "VEN"
                            },
                            {
                                "type": "territories",
                                "id": "VGB"
                            },
                            {
                                "type": "territories",
                                "id": "VNM"
                            },
                            {
                                "type": "territories",
                                "id": "VUT"
                            },
                            {
                                "type": "territories",
                                "id": "XKS"
                            },
                            {
                                "type": "territories",
                                "id": "YEM"
                            },
                            {
                                "type": "territories",
                                "id": "ZAF"
                            },
                            {
                                "type": "territories",
                                "id": "ZMB"
                            },
                            {
                                "type": "territories",
                                "id": "ZWE"
                            }
                        ]
                    },
                    "inAppPurchase": {
                        "data": {
                            "id": inapp_product_id,
                            "type": "inAppPurchases"
                        }
                    }
                },
                "attributes": {
                    "availableInNewTerritories": True
                }
            }
        }
        async with session.post(url, headers=req_headers, json=payload) as _:
            pass


async def updateReviewScreenshot(jwt_token, inapp_product_id):
    # Upload the review screenshot for the given "inapp_product_id". Without doing this, the option to submit app for review remians disabled.
    async with aiohttp.ClientSession() as session:
        # Make asset reservation
        logging.info('Making asset reservation')
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseAppStoreReviewScreenshots"
        payload = {
            "data": {
                "type": "inAppPurchaseAppStoreReviewScreenshots",
                "relationships": {
                    "inAppPurchaseV2": {
                        "data": {
                            "id": inapp_product_id,
                            "type": "inAppPurchases"
                        }
                    }
                },
                "attributes": {
                    "fileName": os.path.basename(APPLE_INAPP_REVIEW_SCREENSHOT),
                    "fileSize": os.path.getsize(APPLE_INAPP_REVIEW_SCREENSHOT)
                }
            }
        }

        upload_id, upload_operations_ds = None, None
        async with session.post(url, headers=req_headers, json=payload) as resp:
            resp_json = (await resp.json())
            upload_id = resp_json['data']['id']
            # In the below line we are explicitly accessing the 0th index of "uploadOperations" because we know that for current screenshot only 1 upload operation is needed.
            # In future when requirement comes to generlize more, it can be taken up easily.
            upload_operations_ds = resp_json['data']['attributes']['uploadOperations'][0]

        # Uploading screenshot
        logging.info('Uploading Screenshot')
        upload_operations_headers = {header['name']: header['value'] for header in upload_operations_ds['requestHeaders']}
        with open(APPLE_INAPP_REVIEW_SCREENSHOT, 'rb') as f:
            file_checksum = hashlib.md5(f.read()).hexdigest()
            f.seek(0)
            async with session.put(upload_operations_ds['url'], headers=upload_operations_headers, data=f.read()) as _:
                pass

        # Commit Screenshot Upload
        logging.info('Commit Screenshot Upload')
        url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseAppStoreReviewScreenshots/%s" % upload_id
        payload = {
            "data": {
                "type": "inAppPurchaseAppStoreReviewScreenshots",
                "id": upload_id,
                "attributes": {
                    "uploaded": True,
                    "sourceFileChecksum": file_checksum
                }
            }
        }
        async with session.patch(url, headers=req_headers, json=payload) as _:
            pass
    return upload_id


async def createReviewSubmission(jwt_token, inapp_product_id, review_upload_id, second_try=False):
    async def deleteReviewScreenShot(jwt_token, review_upload_id):
        logging.info('Deleting old review ID: %s', review_upload_id)
        async with aiohttp.ClientSession() as session:
            req_headers = {
                'Authorization': 'Bearer %s' % jwt_token
            }
            url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseAppStoreReviewScreenshots/%s" % review_upload_id
            async with session.delete(url, headers=req_headers) as _:
                pass

    # Mark the "inapp_product_id" for review so that apple can start reviewing it to make it live.
    # We have written this using a mechanism of max tries because sometimes apple take sometime to process the uploded screen shot in previous step.
    max_tries, process_successful, last_known_error_state = 5, False, None
    for idx_try_count in range(max_tries):
        logging.info('Review Submission Request %s', idx_try_count+1)
        async with aiohttp.ClientSession() as session:
            req_headers = {
                'Authorization': 'Bearer %s' % jwt_token
            }
            url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseSubmissions"
            payload = {
                "data": {
                    "type": "inAppPurchaseSubmissions",
                    "relationships": {
                        "inAppPurchaseV2": {
                            "data": {
                                "type": "inAppPurchases",
                                "id": inapp_product_id
                            }
                        }
                    }
                }
            }
            async with session.post(url, headers=req_headers, json=payload) as resp:
                # Only 201 is accepted as successfull submission. Currently we rely on the success of this final step, to indirectly conclude that all previous steps were successfull.
                # Status code reference: https://developer.apple.com/documentation/appstoreconnectapi/create_a_review_submission_for_an_in-app_purchase#response-codes
                if resp.status != 201:
                    error_state = (await resp.json())['errors']
                    last_known_error_state = error_state
                    logging.error('Error: %s (%s)', error_state[0]['status'], error_state[0]['code'])
                    # When its a case of rate limit exceeded, we directly sleep for 20 seconds, otherwise we sleep as per try count.
                    if error_state[0]['code'] == 'RATE_LIMIT_EXCEEDED':
                        sleep_duration = 20
                    else:
                        sleep_duration = 2 * (idx_try_count+1)
                    # Sleep for a second before trying again
                    logging.info('Sleeping for %s seconds', sleep_duration)
                    await asyncio.sleep(sleep_duration)
                else:
                    logging.info('Review Request Accepted')
                    process_successful = True
            if process_successful:
                break
    if not process_successful:
        if not second_try:
            if review_upload_id is None:
                raise Exception("Review submission failed and 'review_upload_id' not provided")
            logging.error("All attempts to commit failed. Re-starting review screenshot process.")
            await deleteReviewScreenShot(jwt_token, review_upload_id)
            new_review_upload_id = await updateReviewScreenshot(jwt_token, inapp_product_id)
            await createReviewSubmission(jwt_token, inapp_product_id, new_review_upload_id, True)
        else:
            logging.error(last_known_error_state)
            raise Exception("In app product couldn't be sent for review")


async def createInAppProductAndSubmitForReview(origin_wl_id, ios_app_id, country_code, name_brand, final_price, is_any_iap_live,pool):
    jwt_token = getWebApiJWTToken()
    # Step 1: Generating base product
    logging.info('Generating base product for price: %s', final_price)
    inapp_product_id, inapp_product_reporting_id, inapp_product_name = await generateBaseInAppProduct(ios_app_id, jwt_token, name_brand, getPackageSuffixFromPrice(country_code, final_price))
    logging.info('Product created with ID: %s', inapp_product_id)
    # Add the current IAP to the in-process IAP list so that in case of any error, it can be deleted.
    addToInProcessIAP(inapp_product_id)
    # Step 2: Retrieving price point of product
    logging.info('Retrieving price point for product price: %s', final_price)
    price_point_id = await getPricePointIdUsingPrice(jwt_token, country_code, inapp_product_id, final_price)
    if price_point_id is None:
        raise Exception('No price point id could be retrieved for price: %s (%s)' % (final_price, country_code))
    logging.info('price_point_id: %s', price_point_id)
    # Step 3: Updating price using the retrieved pricepoint
    logging.info('Updating price using the retrieved pricepoint')
    await updatePricePoint(jwt_token, country_code, inapp_product_id, price_point_id)
    # Step 4: Updating localization
    logging.info('Updating Localization')
    await updateLocalization(jwt_token, inapp_product_id, getPackageSuffixFromPrice(country_code, final_price))
    # Step 5: Updating availability
    logging.info('Updating Availability')
    await updateAvailability(jwt_token, inapp_product_id)
    # Step 6: Initiating Review Screenshot Process
    logging.info('Initiating Review Screenshot Process')
    review_upload_id = await updateReviewScreenshot(jwt_token, inapp_product_id)
    ######## SLEEP FOR FEW SECONDS AFTER SCREENSHOT UPLOAD #########
    # This reduces the error rate as apple takes some time to process the uploaded screenshot.
    await asyncio.sleep(2.5)
    ################################################################
    # Step 7: Create Review Submission for cases when app isn't newly created.
    # (If not even 1 InApp purchase is live which is the case for apps that are newly created, Apple doesn't allow to submit new InApp purchase products for review)
    if is_any_iap_live:
        logging.info('Creating Review Submission')
        await createReviewSubmission(jwt_token, inapp_product_id, review_upload_id)

    async with pool.acquire() as connection:
        async with connection.transaction():
            sql_insert_query = '''
                INSERT INTO eg_apple_inapp_purchase_products(origin_wl_id, product_iap_id, product_iap_reporting_id, product_iap_name, price)
                VALUES($1, $2, $3, $4, $5);
                '''
            await connection.execute(sql_insert_query,origin_wl_id,inapp_product_id,inapp_product_reporting_id,inapp_product_name,final_price)

    # Removing from in-prcoess IAP list is important to mark the current IAP as success, otherwise in case of any error, all in-process IAPs get deleted.
    removeInProcessIAP(inapp_product_id)
    # Add to global array so that database export is not needed after new IAPs are created
    addIAPIDValueMapping(inapp_product_id, final_price)


async def mainTask(ios_app_id, territory_code, server_base_url, display_name,apple_price_tiers_start_point,apple_price_tiers_last_point):
    
    if os.path.exists(IAP_ID_VALUE_MAPPING_FILE_PATH):
                     
        with open(IAP_ID_VALUE_MAPPING_FILE_PATH, 'r', encoding='utf-8') as f:
            IAP_IDS_VALUE_MAPPING = json.loads(f.read())
    else:
        
        IAP_IDS_VALUE_MAPPING = await dumpDBCreatedIAPs()
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    if not all((ios_app_id, territory_code)):
        
        raise Exception("Invalid value of basic required variables")

    # Get bundle details from "ios_app_id"
    try:
        current_bundle_details = await getBundleDetailsFromAppID(ios_app_id,server_base_url,display_name,pool)
    
    except KeyError:
        logging.error("Bundle not found in Xcode file")
        return
    except IndexError:
        logging.error("Bundle base URL didn't match")
        return

    # Get data of already created IAP products, and also whether if any single IAP is live or not.
    already_created_iap_products_price, is_any_iap_live = await getAlreadyCreatedIAPs(ios_app_id, display_name, territory_code,IAP_IDS_VALUE_MAPPING,pool)

    # We are using "set" because "APPLE_PRICE_TIERS" has duplicate values as its directly copied from "shaman"
    # Initially we create only 55 IAPs due to app rejection. We acn edit the count as per our requirement. To create all IAP, pass empty array.
    for inapp_product_price in sorted(set(APPLE_PRICE_TIERS[territory_code]))[apple_price_tiers_start_point:apple_price_tiers_last_point]:
        if inapp_product_price in already_created_iap_products_price:
            logging.info('Skipped generating IAP as it already exists: %s', inapp_product_price)
            continue
        await createInAppProductAndSubmitForReview(current_bundle_details['origin_wl_id'], ios_app_id, territory_code, display_name, inapp_product_price, is_any_iap_live,pool)
