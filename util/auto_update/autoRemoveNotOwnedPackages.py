import asyncpg, asyncio, os, csv
from dotenv import load_dotenv
from tornado.web import escape
from datetime import datetime
from dateutil import tz

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def getRange(x):
    if x is None:  return []                    # None will be in cases when a client has no specific "package_owned_ranges"
    data_ids = []
    for _ in x:
        data_ids.extend(range(_[0], _[1]+1))
    return data_ids


async def deleteNotOwnedPackagesByConfig(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_cron_services 
            WHERE script_name = 'autoRemoveNotOwnedPackages.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            return  # Return if the cron id is not valid
        l0_excluded_packages = [11892]              # Excluding all packages that are only for priviledged clients and already included in 'exclusive_priviledged_client_package_range', currently we are excluding Medical L0 package with 3 years validity.
        q = "SELECT ID FROM eg_exam_packages WHERE pack_type IN ('PT_1', 'PT_2') AND ID != ALL($1::INT[]) ORDER BY ID;"
        all_l0_packages = [[row['id'], row['id']] for row in await connection.fetch(q, l0_excluded_packages)]
        all_l0_packages.append([11888, 11891])              # Packages for L0 "New Level 0"

        q = '''
            SELECT ID FROM eg_exam_packages 
            WHERE validity = $1 AND level_applicable = $2 AND visibility = $3 AND pack_type = $4;
            '''
        all_l2_packages_with_180_days_vlidity = [[row['id'], row['id']] for row in await connection.fetch(q, 180, 2, 9, 'PT_4')]

        q = '''
            SELECT ID FROM eg_exam_packages 
            WHERE validity = $1 AND level_applicable = $2 AND visibility = $3 AND pack_type = $4;
            '''
        all_l2_packages_with_365_days_vlidity = [[row['id'], row['id']] for row in await connection.fetch(q, 365, 2, 9, 'PT_4')]

        q = "SELECT ID FROM eg_exam_packages WHERE validity = ANY($1::INT[]) AND pack_type = ANY($2::TEXT[]);"
        packages_with_180_and_90_days_vlidity = [[row['id'], row['id']] for row in await connection.fetch(q, [90, 180], ['PT_1', 'PT_2', 'PT_4'])]       

        q = "SELECT ID, validity FROM eg_exam_packages WHERE validity = ANY($1::INT[]) AND visibility = $2 AND pack_type = ANY($3::TEXT[]);"
        all_365_and_180_days_packages = await connection.fetch(q, [180, 365], 9, ['PT_1', 'PT_2', 'PT_3', 'PT_4', 'PT_5', 'PT_6'])
        all_365_days_packages, all_180_days_packages = [], []
        for _ in all_365_and_180_days_packages:
            if _['validity'] == 180:
                all_180_days_packages.append([_['id'], _['id']])
            elif _['validity'] == 365:
                all_365_days_packages.append([_['id'], _['id']])
        
        q = '''
            SELECT ID FROM eg_exam_packages
            WHERE validity = $1 AND level_applicable = $2 AND visibility = $3 AND pack_type = $4;
            '''
        all_l2_packages_with_30_days_validity = [[row['id'], row['id']] for row in await connection.fetch(q, 30, 2, 9, 'PT_4')]
    # Currently 6 month package is not added as it might increase the overall height of package purchase card
    # Hence we are selectively offering it to the clients who demand it. We are not even using it for ourselves, hence not included for "priviledge_client_id"
    np_6_month_package_range = [
        [1499, 1516]
    ]
    all_180_days_packages.extend(np_6_month_package_range)

    # Below packages includes mega packages ids which Unlocks all Type B L0
    mega_packages = [
        [981, 981],
        [982, 982],
        [1018, 1018],
        [3807, 3807]
    ]
    # Below packages includes all premium packages ids which unlock all the L0s (Type A + Type B)
    premium_packages = [
        [2256, 2256],                   # Premium Package 30 days
        [2305, 2305],                   # Premium Package 90 days
        [7910, 7910],                   # Premium Package 180 days
        [1164, 1164]                    # Premium Package 365 days
    ]

    # Some client opt for L2 packages in exams "NTA UGC NET, CSIR NET, TET, IIT JAM"
    # For them we have defined a special coupon group containing these packages.
    type_1_l2_packages = [
            [1019, 1020],                       # Teaching  ->  NTA UGC NET  -> English
            [1080, 1163],                       # Teaching  ->  NTA UGC NET  -> ...
            [1169, 1188],                       # Teaching  ->  CSIR NET -> ...
            [1532, 1541],                       # Teaching  ->  TET -> ...
            [1542, 1543],                       # IIT JAM
            [2196, 2207],                       # IIT JAM
            [2338, 2349]                        # Teaching  ->  NTA UGC NET  -> (newly added L2s)
    ]

    # Currently "all_l2_packages" is kept separately for 2 reasons:
    #   1. Not all clients need it. If its added to all clients then wl_admin package edit will get bloated for now
    all_l2_packages = [
        *type_1_l2_packages,
        # Remaining L2 based packages('PT_4' packages), not covered in "type_1_l2_packages" are added here
        [1006, 1017],
        [1491, 1493],
        [1495, 1498],
        [1518, 1519],
        [1521, 1522],
        [1524, 1525],
        [1527, 1528],
        [1554, 1555],
        [2353, 3785],
        [7813, 7906],
        [7911, 7911],
        [7913, 9397],
        [9408, 9443],
        [9452, 9466],
        [9475, 9561],
        [9563, 9567],
        [9573, 9573],               #Included L2 packages for New Level 0.
        [9921, 11867],
        [11929, 12356],
        [12360, 12366],
        [12395, 12420],             #Included L2 packages for New Level 0.
        [12427, 12427],             #Included L2 packages for New Level 0.
        [12454, 13073],
        [13075, 13098],
        [13099, 13107],              #Included L2 packages for New Level 0.
        [13114, 13177],
        [13197, 13199],
        [13203, 13205]
    ]

    multiple_l2_based_packages  = [
        [2136, 2144],
        [2169, 2171],
        [2263, 2265],
        [2293, 2298],
        [7912, 7912]
    ]

    all_l3_packages = [
        [1022, 1078],
        [1230, 1269],
        [1386, 1487],
        [3808, 7812]
    ]

    # There are certain packages that are needed by only by "priviledged_client" as we do experiment with lots of idea.
    # And at the same time those packages cannot be mentioned with the "package_owners" with the ID of "priviledged_client" because then all the other clients will inherit from it.
    # Hence we are defining here exclusively such that its not part of the basic packages, but gets added to the list when we are updating for "priviledged_client"
    exclusive_priviledged_client_package_range = [
        *premium_packages,
        *multiple_l2_based_packages,   # L2 based combo packages : 'PT_11'
        *all_l2_packages,
        [2121, 2135],                  # Combo/Tri L2 packages
        [2145, 2153],                  # Combo/Tri L2 packages
        [2163, 2168],                  # Combo/Tri L2 packages
        [2172, 2183],                  # Combo/Tri L2 packages
        [2257, 2262],                  # Combo/Tri L2 packages
        [2266, 2292],                  # Combo/Tri L2 packages
        [2299, 2301],                  # Combo/Tri L2 packages
        [2306, 2320],                  # Combo/Tri L2 packages
        [3792, 3806],                  # Combo/Tri L2 packages
        # Below are the L2 packages of validity 30, 90, 365 days for SNAP (l2_id: 8), TISS-NET (l2_id: 255), TISS-MAT (l2_id: 1909), NIMCET (l2_id: 255), JAIIB (l2_id: 2), IISER  (l2_id: 693), MHT CET - LLB (3 Years) (l2_id: 1710), CLAT (UG) (l2_id: 234), NEET MDS (298), NEET PG (1215), NEET UG (300), NCHM JEE (24), IIT JEE (290), BITSAT (289)
        # Currently its added because we are experimenting with custom L2 packages for them.
        [2398, 2398], [2619, 2619], [2687, 2687], [2689, 2689], [3046, 3046], [3124, 3124], [3342, 3342], [3407, 3407], [3409, 3409], [3754, 3754], [8690, 8690], [8737, 8737], [8907, 8907], [9056, 9056], [9118, 9118], [9467, 9469], [9472, 9474], [8481, 8481], [2566, 2566], [3290, 3290], [2566, 2566], [2625, 2625], [2725, 2725], [2916, 2916], [3290, 3290], [3348, 3348], [3444, 3444], [3624, 3624], [8481, 8481], [8885, 8887], [2561, 2561], [3285, 3285], [8883, 8883], [8744, 8744], [2536, 2536], [3260, 3260], [2553, 2553], [3277, 3277], [8381, 8381],
        # Exclusive L2 packages of validity 30, 90, 365 days for exams in L1: "CSIR NET" & "UGC NET"
        [1019, 1020], [1080, 1111], [1113, 1129], [1169, 1170], [1172, 1174], [1176, 1178], [1180, 1182], [1184, 1186], [1188, 1188], [2338, 2344], [2346, 2346], [2348, 2348], [3013, 3013], [3721, 3721], [8229, 8232], [8324, 8324], [9132, 9133], [9455, 9456], [9458, 9460], [9462, 9464], [9466, 9466],
        # L2 based packages for exam : School Level - All India
        [1006, 1017], [1907, 1946], [2356, 2362], [2500, 2503], [2505, 2505], [2658, 2659], [2702, 2702], [2727, 2731], [2736, 2738], [2743, 2744], [2769, 2771], [2775, 2775], [2787, 2788], [2889, 2897], [2913, 2913], [3082, 3088], [3226, 3227], [3229, 3229], [3378, 3379], [3446, 3450], [3454, 3456], [3461, 3462], [3487, 3489], [3503, 3504], [3605, 3605], [3621, 3621], [8406, 8406], [8408, 8408], [8433, 8441], [8447, 8448], [8450, 8451], [8457, 8465], [8467, 8468], [8470, 8470], [8479, 8479], [8646, 8646], [8741, 8741], [8786, 8786], [8864, 8864], [8884, 8884], [9212, 9219], [9307, 9307], [9397, 9397], [9417, 9417], [9946, 9946], [10134, 10135], [10357, 10358], [10598, 10620], [10623, 10625], [10629, 10630], [10647, 10649], [10658, 10659], [10697, 10700], [10904, 10906], [11010, 11010], [11330, 11330], [11354, 11354], [11547, 11548], [11608, 11608], [11632, 11632], [11820, 11821],
        # L2 based packages for exam : School Level - State Boards
        [2094, 2114], [2734, 2735], [2740, 2742], [2745, 2746], [2749, 2752], [2756, 2763], [2766, 2767], [3452, 3453], [3458, 3460], [3463, 3464], [3467, 3470], [3474, 3481], [3484, 3485], [8442, 8446], [8449, 8449], [8452, 8456], [8466, 8466], [8469, 8469], [8471, 8478], [9222, 9296], [9311, 9385], [9487, 9561], [10083, 10083], [10129, 10130], [10143, 10147], [10306, 10306], [10352, 10353], [10366, 10370], [10621, 10622], [10626, 10627], [10631, 10646], [10832, 10832], [11250, 11324], [11496, 11496], [11542, 11543], [11557, 11561], [11769, 11769], [11815, 11816], [11829, 11833],
        # L2 based packages for exams: MET and SLAT
        [2399, 2399], [2795, 2795], [3125, 3125], [3511, 3511], [8821, 8821], [9053, 9053],
        # Complimentary packages with 4 days validity
        [1556, 2114],
        [11892, 11892],              # Newly created packages for L0 "Medical" with 3 years validity
        [13074, 13074]               # Premium package with 5 years validity
    ]
    exclusive_priviledged_client_packages = getRange(exclusive_priviledged_client_package_range)

    # This list is helpful when we need to exclude any package for the priviledged clients.
    priviledged_client_exclude_packages = [
        942,                        # L0 package "Medical" with 1 year validity. We are removing this package because we are giving the 3 years validity package instead of the 1-year validity package at the same price.
        981, 982, 1018, 3807        # All Mega packages. We are removing these packages because we are optimizing the price for the test series with the APEX team. They suggested removing these packages from our portal.
    ]

    '''
    The idea of various variable found below is:
        • allow_only_owned_packs
            If this is set to "True" only the packages defined in 'package_owned_ranges' will be exist
            If this is set to "False", packages will be imported with follwing idea: 'package_owned_ranges' + 'priviledged_client_package' - 'exclude_packages'

        • package_owned_ranges
            Package ranges exclusively owned by the client

        • exclude_packages
            Packages to be excluded. This column is helpful in cases when we need all the 'priviledged_client_package' excluding one.
            Hence instead of mentioning all, we go with a list of exclusions.
    '''
    default_test_series_packages = [
        [937, 1005],                    # Normal L0, Mega Packages
        [1018, 1018],                   # Mega package 90 days
        [1270, 1272],                   # Type A 90 days
        [1488, 1490],                   # Normal L0
        [2157, 2159],                   # Packages for new L0 Finance
        [2322, 2325],                   # Newly added 6 month versions of Type A L0s: Civil Services, Engineering Entrance, Medical, Finance
        [11884, 11887],                 # Newly created packages for L0 "License"
        [11888, 11891],                 # Newly created packages for L0 "New Level 0"
        *np_6_month_package_range,
        [3807, 3807],                   # Mega Pack 6 month
        [11900, 11900],                 # Premium Packages with 1 day validity
        [13108, 13108],                 # Newly created packages for CUET L0s
        [13110, 13111],
        [13113, 13113],
        [13203, 13205]
    ]
    package_owners = {
        # Kendrika
        40: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
               *type_1_l2_packages
            ]
        },
        # Youngmind Tutorials Mysuru
        109: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *type_1_l2_packages
            ]
        },
        # testseries.ugcnetcoaching.in
        116: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *type_1_l2_packages
            ]
        },
        # edwaar.edugorilla.com
        515: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *exclusive_priviledged_client_package_range
            ]
        }
    }

    packages = {
        '1' : all_l0_packages,
        '2' : mega_packages,
        '3' : all_l2_packages,
        '4' : premium_packages,
        '5' : all_l2_packages_with_180_days_vlidity,
        '6' : all_l2_packages_with_365_days_vlidity,
        '7' : packages_with_180_and_90_days_vlidity,
        '8' : all_180_days_packages,
        '9' : all_365_days_packages,
        '10' : all_l3_packages,
        '11' : all_l2_packages_with_30_days_validity
    }
    async with pool.acquire() as connection:
        q = '''
            SELECT client_id, meta_value 
            FROM eg_whitelabel_client_features 
            WHERE meta_key = $1 
            ORDER BY client_id;
            '''
        db_result_client_pacakage = await connection.fetch(q, 'ft_allow_package')
        if db_result_client_pacakage is not None:
            for row in db_result_client_pacakage:
                owned_packages = []
                meta_value = escape.json_decode(row['meta_value'])
                allowed_package_ids = meta_value['allowed_packages']
                custom_packages = []
                excluded_packages = []
                if meta_value['custom_packages']:
                    custom_packages = list(map(int, meta_value['custom_packages']))
                if meta_value['excluded_packages']:
                    excluded_packages = list(map(int, meta_value['excluded_packages']))
                for _ in allowed_package_ids:
                    owned_packages.extend(packages[_])
                if custom_packages:
                    custom_packages = [[package_ids, package_ids] for package_ids in custom_packages]
                    owned_packages.extend(custom_packages)
                if row['client_id'] not in package_owners:
                    package_owners[row['client_id']] = {
                        'exclude_packages': excluded_packages,
                        'package_owned_ranges': owned_packages,
                    }
                else:
                    if package_owners[row['client_id']]['package_owned_ranges'] is not None:
                        package_owners[row['client_id']]['package_owned_ranges'].extend(owned_packages)
                    else:
                        package_owners[row['client_id']]['package_owned_ranges'] = owned_packages
                    if package_owners[row['client_id']]['exclude_packages'] is not None:
                        package_owners[row['client_id']]['exclude_packages'].extend(excluded_packages)
                    else:
                        package_owners[row['client_id']]['exclude_packages'] = excluded_packages
                package_owners[row['client_id']]['allow_only_owned_packs'] = meta_value['allow_only_owned_packs']
    priviledge_client_id = 1
    priviledge_client_packages = getRange(default_test_series_packages)
    async with pool.acquire() as connection:
        async with connection.transaction():
            ##############################################################################################################################
            # Make sure that no extra package exists in eg_exam_packages not covered by all ranges defined here
            all_packages = []
            for po in package_owners.values():                                          # Add data from package owners
                all_packages.extend(getRange(po['package_owned_ranges']))
            all_packages.extend(exclusive_priviledged_client_packages)                  # Add data from "priviledged_client" defined packages
            all_packages.extend(priviledge_client_packages)                             # Add data from default testseries packages.
            all_packages = sorted(list(set(all_packages)))
            q = "SELECT ID, pack_name, level_applicable, validity FROM eg_exam_packages WHERE ID != ALL($1::int[]);"
            results = await connection.fetch(q, all_packages)
            if results:
                print(' @@ ERROR: Not all packages covered @@')
                for res in results:
                    print(res)
                return
            else:
                print(' ## All packages covered here. Good to proceed next. ##')
            ##############################################################################################################################
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                # Get the allowed packages for the client
                p_owner = package_owners.get(wlc['id'])
                if p_owner:
                    if p_owner['allow_only_owned_packs']:
                        allowed_packages = getRange(package_owners[wlc['id']]['package_owned_ranges'])
                    else:
                        allowed_packages = getRange(package_owners[wlc['id']]['package_owned_ranges']) + priviledge_client_packages
                        # Remove excluded packages
                    allowed_packages = list(filter(lambda x: x not in package_owners[wlc['id']]['exclude_packages'], allowed_packages))
                else:
                    allowed_packages = priviledge_client_packages

                # If its the "priviledge_client" then append packages that are exclusively needed by it
                # if wlc['id'] == priviledge_client_id:
                #     allowed_packages.extend(exclusive_priviledged_client_packages)
                #     allowed_packages = list(filter(lambda x: x not in priviledged_client_exclude_packages, allowed_packages))
                # Delete packages not belonging to "allowed_packages"
                if db_commit:
                    '''
                    Before deleting from eg_exam_package_wl_client, we firstly removed all the dependent offers from eg_offers
                    for those whose package_id is going to be removed from eg_exam_package_wl_client
                    '''
                    q = "DELETE FROM eg_%s_offers WHERE package_id != ALL($1::INT[]);" % wlc['id']
                    await connection.execute(q, allowed_packages)

                    q = "DELETE FROM eg_%s_offer_package_map WHERE package_id != ALL($1::INT[]);" % wlc['id']
                    await connection.execute(q, allowed_packages)
                    
                    q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID != ALL($1::INT[]) RETURNING *;" % wlc['id']
                    resp = await connection.fetch(q, allowed_packages)
                    if resp:
                        print('>> Delete packages for client_id %s: %s packages' % (wlc['id'], len(resp)))
                    if 0:
                        q = '''
                            SELECT meta_value
                            FROM eg_whitelabel_client_features
                            WHERE client_id = $1 AND meta_key = $2;
                            '''
                        currency_id = await connection.fetchval(q, wlc['id'], 'ft_allow_international_currency')
                        if currency_id:
                            q = '''
                                SELECT meta_value
                                FROM eg_general_configurations_data
                                WHERE meta_key = $1;
                                '''
                            supported_currency = await connection.fetchval(q, 'supported_currency_mapping')
                            currency_exchange_rate = escape.json_decode(supported_currency)[currency_id]['exchange_rate']
                        else:
                            currency_exchange_rate = 1
                        # This should be run optionally when needed. Because many times packages are created much after we have onboarded the clients
                        q = '''
                            INSERT INTO eg_%s_exam_package_wl_client(ID, pack_name, pack_descr, pack_orig_price, pack_curr_price, l5_test_count)
                                SELECT ID, pack_name, '__', orig_price/$1, price/$1, 0
                                FROM eg_exam_packages
                                WHERE level_applicable = ANY(array[0, 2, 3])
                                AND ID NOT IN (
                                    SELECT ID
                                    FROM eg_%s_exam_package_wl_client
                                ) AND ID = ANY($2::int[])
                            RETURNING ID;''' % (wlc['id'], wlc['id'])
                        res = await connection.fetch(q, currency_exchange_rate, allowed_packages)
                        print('>> Delete packages for client_id %s: %s packages' % (wlc['id'], len(res)))
                else:
                    q = "SELECT ID, pack_name FROM eg_%s_exam_package_wl_client WHERE ID != ALL($1::int[]);" % wlc['id']
                    resp = await connection.fetch(q, allowed_packages)
                    if resp:
                        print('\n>> Deletions needed for client id:', wlc['id'])
                        for res in resp:
                            print('  | ', res)

            # Update the cron last run date
            q = '''
                INSERT INTO eg_cron_services_log (cron_id, date_created)
                VALUES ($1, $2);
                '''
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


async def getAllParents(connection, level_applicable, node_id):
    if level_applicable == 0:
        q = "SELECT exam_name AS l0_name FROM eg_exams WHERE ID=$1;"
        res = await connection.fetchrow(q, node_id)
        return [res['l0_name']]

    elif level_applicable == 1:
        q = '''
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            WHERE L1.ID=$1;
            '''
        res = await connection.fetchrow(q, node_id)
        return [res['l0_name'], res['l1_name']]

    elif level_applicable == 2:
        q = '''
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            WHERE L2.ID=$1;
            '''
        res = await connection.fetchrow(q, node_id)
        return [res['l0_name'], res['l1_name'], res['l2_name']]

    elif level_applicable == 3:
        q = '''
            SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
            FROM eg_exams AS L0
            INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
            WHERE L3.ID=$1 AND L3.level=3;
            '''
        res = await connection.fetchrow(q, node_id)
        return [res['l0_name'], res['l1_name'], res['l2_name'], res['l3_name']]

    else:
        raise Exception


async def generatePackageDetailsCSV():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    csv_data = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT EP.ID as package_id, EP.pack_name, EP.validity, EP.level_applicable, EPMT.exam_id, EPMT.section_id
                FROM eg_exam_packages AS EP
                INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
                ORDER BY package_id;
                '''
            results = await connection.fetch(q)
            for res in results:
                parents_data = await getAllParents(connection, res['level_applicable'], res['exam_id'] if res['exam_id'] else res['section_id'])
                temp_data = [res['package_id'], res['pack_name'], res['validity'], res['level_applicable'], '', *parents_data]
                csv_data.append(temp_data)

    with open('packages_data.csv', 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['pack_id', 'pack_name', 'validity', 'level_applicable', '', 'l0_name', 'l1_name', 'l2_name', 'l3_name'])
        writer.writerows(csv_data)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(deleteNotOwnedPackagesByConfig(db_commit=True))
    else:
        loop.run_until_complete(generatePackageDetailsCSV())
