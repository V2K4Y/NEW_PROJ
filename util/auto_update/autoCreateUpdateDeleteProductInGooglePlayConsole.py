import os, json, asyncpg, asyncio, aiohttp
from dotenv import load_dotenv
from oauth2client.service_account import ServiceAccountCredentials
from datetime import datetime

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


def getAccessTokenForDevAccount(app_acc_email):
    '''
    Update class variable "ACCESS_TOKEN" value for the email "app_acc_email"
    '''
    service_account_folder_path = '../../handlers/services/SERVICE_ACCOUNTS/GOOGLE_PLAY'
    scope = "https://www.googleapis.com/auth/androidpublisher"
    acc_config_file_path = "%s/%s.json" % (service_account_folder_path, app_acc_email)
    if not os.path.exists(acc_config_file_path):
        raise Exception("Email not registered for this app: %s" % acc_config_file_path)

    credentials = ServiceAccountCredentials.from_json_keyfile_name(acc_config_file_path, scope)
    access_token_info = credentials.get_access_token()
    return access_token_info.access_token

def structurePayloadData(app_package_name, data):
    '''
    Structure the data according to google play documentation
    DOC: https://developers.google.com/android-publisher/api-ref/inappproducts
    '''

    title = '%s (%s Days)' % (data[1], data[3])
    payload = {
        'sku': 'eg_play_%s' % data[0],
        'status': 'active',
        'packageName': app_package_name,
        'listings': {
            'en-US': {
                'description': 'Buy %s' % title,
                'title': title,
            },
        },
        'purchaseType': 'managedUser',
        'defaultLanguage': 'en-US',
        'prices': {
            'IN': {
                'currency': 'INR',
                'priceMicros': str(int(data[2] * 1000000)), # The price in millionths of the currency base unit represented as a string.
            },
        },
        'defaultPrice': {
            'currency': 'INR', # 3 letter Currency code, as defined by ISO 4217.
            'priceMicros': str(int(data[2] * 1000000)), # The price in millionths of the currency base unit represented as a string.
        },
    }
    return payload

async def handleInAppProduct(access_token, app_package_name, payload=None, sku=None, handle_type=None):
    '''
    This function does 3 jobs
        1. Create: It creates new products in google play console according to the app_package_name
        2. Update: Update the existing packages
        3. Delete: Delete package from google play console
    '''

    response_data = dict()      # Google does sent an empty response for deleting a product 
    async with aiohttp.ClientSession() as session:
        response_ds = {
            'status': False,
            'error_msg': None,
            'data': dict()
        }
        headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % access_token
        }

        if handle_type == 'create':
            url = 'https://www.googleapis.com/androidpublisher/v3/applications/%s/inappproducts?autoConvertMissingPrices=true' % app_package_name
            res = await session.post(url, headers=headers, json=payload)
            response_data = await res.json()
        elif handle_type == 'update':
            url = 'https://www.googleapis.com/androidpublisher/v3/applications/%s/inappproducts/%s?autoConvertMissingPrices=true' % (app_package_name, sku)
            res = await session.put(url, headers=headers, json=payload)
            response_data = await res.json()
        elif handle_type == 'delete':
            url = 'https://www.googleapis.com/androidpublisher/v3/applications/%s/inappproducts/%s' % (app_package_name, sku)
            res = await session.delete(url, headers=headers)
            
            # Google sends blank response for successfull delete package request and error senponse for failed request
            # First we are checking if there is blacnk response or not
            response_data_for_deleted = await res.text()
            if response_data_for_deleted:
                response_data = json.loads(response_data_for_deleted)
        else:
            raise Exception("Invalid handle type!")
    
    if 'error' not in response_data:
        response_ds['status'] = True
        response_ds['data'] = response_data
    else:
        response_ds['error_msg'] = response_data['error']['message']
    
    return response_ds


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:

        # STEP 1: Fetch the package according to the app from database
        # Get existing google play product details
        q = '''
            SELECT AAP.ID AS app_package_id, AAP.package_name AS app_package_name, GDA.acc_email AS developer_email, AAEP.package_id AS google_product_id, AAEP.exam_package_id, AAEP.price::FLOAT AS product_price
            FROM eg_android_app_packages AS AAP
            INNER JOIN eg_googleplay_dev_accounts AS GDA ON GDA.ID=AAP.google_dev_account_id
            INNER JOIN eg_android_app_exam_packages AS AAEP ON AAEP.android_app_package_id=AAP.ID
            WHERE AAP.active_google_billing
            '''
        gp_res = await connection.fetch(q)

        # Get current packages according to the L2s connected with the app package name
        q = '''
            SELECT AAP.ID AS app_package_id, AAP.package_name AS app_package_name, GDA.acc_email AS developer_email, EP.ID AS product_id, EP.pack_name AS product_name, EPWC.pack_curr_price::FLOAT AS product_price, EP.validity::INTEGER AS product_validity
            FROM eg_android_app_packages AS AAP
            INNER JOIN eg_googleplay_dev_accounts AS GDA ON GDA.ID=AAP.google_dev_account_id
            INNER JOIN (
                SELECT ID, exam_id FROM eg_sections WHERE level=3
            ) AS ES ON ES.exam_id=AAP.l2_id
            INNER JOIN eg_l3_id_package_map AS LIPM ON LIPM.l3_id=ES.ID
            INNER JOIN eg_exam_packages AS EP ON EP.ID=LIPM.package_id
            INNER JOIN eg_1_exam_package_wl_client AS EPWC ON EPWC.ID=EP.ID
            WHERE EP.visibility=9 AND AAP.active_google_billing
            GROUP BY (AAP.ID, GDA.acc_email, EP.ID, EPWC.pack_curr_price)
            '''
        cap_res = await connection.fetch(q)
    
    # STEP 2: Restructure data for quick checking the packages addition or modification
    google_billing_products = dict()
    for gp_product in gp_res:
        if gp_product['developer_email'] not in google_billing_products:
            google_billing_products[gp_product['developer_email']] = dict()
        single_gp_product = [gp_product['google_product_id'], gp_product['exam_package_id'], gp_product['product_price'], True]
        if gp_product['app_package_name'] not in google_billing_products[gp_product['developer_email']]:
            google_billing_products[gp_product['developer_email']][gp_product['app_package_name']] = {
                'id': gp_product['app_package_id'],
                'data': []
            }
        google_billing_products[gp_product['developer_email']][gp_product['app_package_name']]['data'].append(single_gp_product)
    
    alotted_packages = dict()
    for package in cap_res:
        '''
        This variable regulates if a new package will be created or existing package will be updated or deleted.
        So, we are using some integers to differenciate between these states
            > 1: Create
            > 2: Update
        '''
        changed_package_type = None
        if package['developer_email'] in google_billing_products:
            if package['app_package_name'] in google_billing_products[package['developer_email']]:
                pack = list(filter(lambda x: x[1] == package['product_id'], google_billing_products[package['developer_email']][package['app_package_name']]['data']))
                if len(pack) > 0:
                    pack[0][3] = False
                    if pack[0][2] != package['product_price']:
                        changed_package_type = 2
                else:
                    changed_package_type = 1
            else:
                changed_package_type = 1
        else:
            changed_package_type = 1
        
        if changed_package_type is not None:
            if package['developer_email'] not in alotted_packages:
                alotted_packages[package['developer_email']] = dict()
            single_package_information = [package['product_id'], package['product_name'], package['product_price'], package['product_validity'], changed_package_type]

            if package['app_package_name'] not in alotted_packages[package['developer_email']]:
                alotted_packages[package['developer_email']][package['app_package_name']] = {
                    'id': package['app_package_id'],
                    'data': []
                }
            alotted_packages[package['developer_email']][package['app_package_name']]['data'].append(single_package_information)

    # STEP 3: Create product in google billing
    google_app_product_data_for_insert = list()
    for developer_email, developer_app_data in alotted_packages.items():
        print(">> Package creation or updation started: %s" % developer_email)
        access_token = getAccessTokenForDevAccount(developer_email)
        for app_package_name, package_data in developer_app_data.items():
            print(">> App: %s" % app_package_name)
            for package in package_data['data']:
                payload = structurePayloadData(app_package_name, package)
                if package[4] == 1:     # Create new product
                    google_package_data = await handleInAppProduct(access_token, app_package_name, payload=payload, handle_type='create')
                elif package[4] == 2:   # Update the existing product
                    google_package_data = await handleInAppProduct(access_token, app_package_name, payload=payload, sku=payload['sku'], handle_type='update')
                else:
                    raise Exception("Some data missing!")
                
                if google_package_data['status']:
                    google_app_product_data_for_insert.append(
                        [google_package_data['data']['sku'], package_data['id'], package[0], package[2]]
                    )
                else:
                    print(google_package_data['error_msg'])

    # STEP 4: Insert the created products into database
    if len(google_app_product_data_for_insert) > 0:
        print(">>Update or Insert the product in the database")
        batch_size = 100
        for pd_idx in range(0, len(google_app_product_data_for_insert), batch_size):
            curr_batch_google_app_product_data_for_insert = google_app_product_data_for_insert[pd_idx : pd_idx + batch_size]
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_android_app_exam_packages (package_id, android_app_package_id, exam_package_id, price)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (android_app_package_id, exam_package_id)
                        DO UPDATE SET price=$4;
                        '''
                    await connection.executemany(q, curr_batch_google_app_product_data_for_insert)
        print(">>Completed")
    else:
        print("No package has changed!")

    # STEP 5: Find inactive packages to delete from google play and database
    print(">> Started to find packages to delete")
    deleted_packages = list()       # [app_package_id, exam_package_id]
    for developer_email, apps in google_billing_products.items():
        access_token = getAccessTokenForDevAccount(developer_email)

        for app_package, package_data in google_billing_products[developer_email].items(): 
            for single_package in package_data['data']:
                if single_package[3]:
                    google_package_data = await handleInAppProduct(access_token, app_package, sku=single_package[0], handle_type='delete')
                    if google_package_data['status']:
                        async with pool.acquire() as connection:
                            async with connection.transaction():
                                q = "DELETE FROM eg_android_app_exam_packages WHERE android_app_package_id=$1 AND exam_package_id=$2;"
                                await connection.execute(q, package_data['id'], single_package[1])
                        print(">> Deleted package: %s" % single_package[0])
                    else:
                        print(google_package_data['error_msg'])
    
    if len(deleted_packages) == 0:
        print(">> No package found to delete")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())