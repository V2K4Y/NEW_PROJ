import asyncio, aiohttp, json, os, asyncpg
from dotenv import load_dotenv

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


LEDSQUARED_AUTH_KEYS = dict()
LEADSQUARED_HIERARCHY_JSON_FILE_PATH_RAW = 'leadsquared_user_hierarchy.json'
LEADSQUARED_HIERARCHY_JSON_FILE_PATH_FLATTENED = 'leadsquared_user_hierarchy_flattened.json'
LEADSQUARED_HIERARCHY_JSON_FILE_PATH_REPORTEE_ARRAY = 'leadsquared_user_hierarchy_reportee_array.json'


async def dumpHierarchyJson():
    async def getImmediateReportees(user_id):
        while True:
            async with aiohttp.ClientSession() as session:
                url = "https://api-in21.leadsquared.com/v2/UserManagement.svc/User/AdvancedSearch"
                headers = {
                    "Content-Type": "application/json"
                }
                params = {
                    'accessKey': LEDSQUARED_AUTH_KEYS['leadsquared_access_key'],
                    'secretKey': LEDSQUARED_AUTH_KEYS['leadsquared_secret_key'],
                    'UserId': user_id
                }
                data = {
                    "Columns": {
                        "Include_CSV": "UserID,FirstName,LastName,EmailAddress,ManagerUserId"
                    },
                    "GroupConditions": [
                        {
                            "Condition": [
                                {
                                    "LookupName": "ManagerUserId",
                                    "Operator": "eq",
                                    "LookupValue": user_id,
                                    "ConditionOperator": "AND"
                                },
                                {
                                    "LookupName": "StatusCode",
                                    "Operator": "eq",
                                    "LookupValue": "0"
                                }
                            ]
                        }
                    ],
                    "Paging": {
                        "PageIndex": 1,
                        "PageSize": 100
                    }
                }

                resp = await session.post(url, headers=headers, params=params, data=json.dumps(data))
                if resp.status != 200:
                    await asyncio.sleep(2)
                else:
                    return await resp.json()

    async def traverser(existing_ds):
        new_item_added = False
        for user_ds in existing_ds.values():
            if isinstance(user_ds.get('descendant'), dict):
                new_item_added = await traverser(user_ds['descendant'])
            else:
                if 'descendant' in user_ds and user_ds['descendant'] is None:
                    # If descendant key exist with "None" value it means it has been traveresed earlier and hence we can skip
                    continue
                else:
                    # As "descendant" doesn't exist, we do API call to get descendant data
                    new_item_added = True
                    response_users = await getImmediateReportees(user_ds['user_id'])
                    if response_users['SearchInfo']['TotalUsers'] == 0:
                        user_ds['descendant'] = None
                    else:
                        user_ds['descendant'] = {}
                        for resp_user_ds in response_users['Users']:
                            user_ds['descendant'][resp_user_ds['EmailAddress'].lower()] = {
                                "name": resp_user_ds['FirstName'] + " " + resp_user_ds['LastName'],
                                "user_id": resp_user_ds['UserId']
                            }
        return new_item_added

    def getFlattenedJSON(data):
        def recursivelyFlatten(flattened_json, parent_id, obj):
            for key, value in obj.items():
                flattened_json[key] = parent_id
                if value.get('descendant') is not None:
                    recursivelyFlatten(flattened_json, key, value['descendant'])
        flattened_json = {}
        recursivelyFlatten(flattened_json, None, data)
        return flattened_json

    def getReporteeArray(hierarchy):
        def recursivelyFlatten(flattened_json, obj):
            for key, value in obj.items():
                flattened_json[key] = value
                if value['descendant'] is not None:
                    recursivelyFlatten(flattened_json, value['descendant'])

        def recursivelyConvertObjectIntoArray(obj, curr_array):
            if obj['descendant']:
                for key, value in obj['descendant'].items():
                    curr_array.append(key)
                    recursivelyConvertObjectIntoArray(value, curr_array)

        # Flatten the JSON first, so that we can iterare
        flattened_json = {}
        recursivelyFlatten(flattened_json, hierarchy)

        # Turn the internal value of objects into an array
        for key, value in flattened_json.items():
            curr_array = []
            recursivelyConvertObjectIntoArray(value, curr_array)
            flattened_json[key] = curr_array
        return flattened_json

    # Vipul's user id
    hierarchy = {
        "vipulmishra@edugorilla.com": {
            "name": "Vipul Mishra",
            "user_id": "50dad94d-8717-11ea-8dd7-029e1407a868",
        }
    }

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = 'SELECT key_name, key_value FROM eg_cached_data_per_portal WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);'
        db_result_rows = await connection.fetch(q, 1, ['leadsquared_access_key', 'leadsquared_secret_key'])

    global LEDSQUARED_AUTH_KEYS
    for res in db_result_rows :
        LEDSQUARED_AUTH_KEYS[res['key_name']] = res['key_value']

    while True:
        new_item_added = await traverser(hierarchy)
        if not new_item_added:
            break

    with open(LEADSQUARED_HIERARCHY_JSON_FILE_PATH_RAW, 'w', encoding='utf-8') as f:
        f.write(json.dumps(hierarchy, indent=4))

    with open(LEADSQUARED_HIERARCHY_JSON_FILE_PATH_FLATTENED, 'w', encoding='utf-8') as f:
        f.write(json.dumps(getFlattenedJSON(hierarchy), indent=4))

    with open(LEADSQUARED_HIERARCHY_JSON_FILE_PATH_REPORTEE_ARRAY, 'w', encoding='utf-8') as f:
        f.write(json.dumps(getReporteeArray(hierarchy), indent=4))


def getManagerEmails(user_email):
    if not os.path.exists(LEADSQUARED_HIERARCHY_JSON_FILE_PATH_FLATTENED):
        print("Data file does not exist")
        return

    flattened_json = None
    with open(LEADSQUARED_HIERARCHY_JSON_FILE_PATH_FLATTENED, 'r', encoding='utf-8') as f:
        flattened_json = json.loads(f.read())

    curr_email, manager_emails = user_email, []
    while curr_email is not None:
        curr_email = flattened_json[curr_email]
        if curr_email is not None:
            manager_emails.append(curr_email)
    print(manager_emails)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(dumpHierarchyJson())
    else:
        getManagerEmails("adityakamal@edugorilla.org")