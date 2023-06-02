import asyncpg, asyncio, os, csv
from dotenv import load_dotenv
from tornado.web import escape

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

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_exam_packages WHERE pack_type IN ('PT_1', 'PT_2') ORDER BY ID;"
        all_l0_packages = [[row['id'], row['id']] for row in await connection.fetch(q)]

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
    # Currently 6 month package is not added as it might increase the overall height of package purchase card
    # Hence we are selectively offering it to the clients who demand it. We are not even using it for ourselves, hence not included for "priviledge_client_id"
    np_6_month_package_range = [
        [1499, 1516]
    ]

    # Below packages includes mega packages ids which Unlocks all Non-Prestigious L0
    mega_packages = [
        [981, 981],
        [982, 982],
        [1018, 1018],
        [3807, 3807]
    ]
    # Below packages includes all premium packages ids which unlock all the L0s (Prestigious + Non-Prestigious)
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
        [9921, 11867],
        [11929, 12356],
        [12360, 12366]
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

    all_365_days_packages = [
        [938, 938],
        [940, 940],
        [942, 942],
        [944, 944],
        [946, 946],
        [948, 948],
        [950, 950],
        [952, 952],
        [954, 954],
        [956, 956],
        [958, 958],
        [960, 960],
        [962, 962],
        [964, 964],
        [966, 966],
        [968, 968],
        [970, 970],
        [972, 972],
        [974, 974],
        [979, 979],
        [1489, 1489],
        [2159, 2159],
        [11888, 11888]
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
        [11892, 11892]              # Newly created packages for L0 "Medical" with 3 years validity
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

    package_owners = {
        # EduGorilla (priviledged client)
        1:  {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                    [937, 1005],                    # Normal L0, Mega Packages
                    [1018, 1018],                   # Mega package 90 days
                    [1270, 1272],                   # Prestigious 90 days
                    [1488, 1490],                   # Normal L0
                    [2157, 2159],                   # Packages for new L0 Finance
                    [2322, 2325],                   # Newly added 6 month versions of Prestigious L0s: Civil Services, Engineering Entrance, Medical, Finance
                    [11884, 11887],                 # Newly created packages for L0 "License"
                    [11888, 11891],                 # Newly created packages for L0 "Online Test"
                    *np_6_month_package_range,
                    [3807, 3807],                   # Mega Pack 6 month
                    [11900, 11900]                   # Premium Packages with 1 day validity
            ]
        },
        # testseries.careerbreeder.com
        2: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # Shortnotes
        10: {
            'allow_only_owned_packs': False,
            'exclude_packages': [981, 982, 1018],   # Exclude Mega Packs
            'package_owned_ranges': None,
        },
        # testseries.shielddefenceacademy.com
        26: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1499, 1499],
                [3807, 3807]
            ],
        },
        # Oswal Publishers
        33: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1006, 1017],                       # School level 
                [1022, 1078],
                [1230, 1269]
            ]
        },
        # Oswaal Books
        34: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1164, 1164]                        # Specimen Copy
            ]
        },
        # Kendrika
        40: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
               *type_1_l2_packages
            ]
        },
        # achieverstest.com
        60: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *np_6_month_package_range
            ]
        },
        # BSC Academy
        69: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1315, 1487]
            ]
        },
        # Studybuzz
        72: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [958, 958]                          # 1 year "Law, Arts, Commerce"
            ]
        },
        # Exampur
        77: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1491, 1498]                        # 1 year L2 packages create for exams in Railway
            ]
        },
        # testseries.allin1commerceacademy.in (Manish)
        94: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *np_6_month_package_range
            ]
        },
        # testseries.pfda.in (Vipul)
        95: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),

            'package_owned_ranges': [
                *np_6_month_package_range
            ]
        },
        # exam.sarthakias.com
        100: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [937, 938, 1271],                   # L0 packages for Civil Services
                [1517, 1528],                       # These are L2 packages for Civil Services > Upsc Prelims (Mock Tests, Papaer I, Paper II, Previous Year Papers)
                [1553, 1555]                        # These are L2 packages for Civil Services > Upsc Prelims (NCERT)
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
        # test.warriorsdefenceacademy.com
        110: {
            'allow_only_owned_packs': False,
            'exclude_packages': [981, 982, 1018],   # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.ugcnetcoaching.in
        116: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *type_1_l2_packages
            ]
        },
        # test.astral.education
        119: {
            'allow_only_owned_packs': False,
            'exclude_packages': [981, 982, 1018],   # Client doesn't want mega package
            'package_owned_ranges': [
                [2208, 2223],                       # NP 1 day
                [2224, 2239],                       # NP 7 days
                [2240, 2255]                        # NP 15 days
            ]
        },
        # testseries.guruchemacademy.in (client needed admin access for all exams for personal evaluation as mentioned by Vipul)
        121: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1164, 1164]
            ]
        },
        # targetwithpsparihar.com
        132: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testseries.edunguru.com (currently we are dealing with edunguru to sell only 3 month and 12 month L2 packages. Rest is nto added to prevent any package confusion for client)
        # (demo domain for edunguru)
        135: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *all_l3_packages,
                *all_l0_packages,
                [9562, 9562], [9568, 9571],             # Client PG: edunguru
                [9398, 9407]                            # Client PG: edunguru
            ]
        },
        # testseries.forceacademyindore.com
        136: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *np_6_month_package_range
            ]
        },
        # tests.edunguru.com
        # (live domain for edunguru)
        137: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *all_l3_packages,
                *all_l0_packages,
                [9562, 9562], [9568, 9571],             # Client PG: edunguru
                [9398, 9407]                            # Client PG: edunguru
            ]
        },
        # testseries.navigateinstitute.com
        139: {
            'allow_only_owned_packs': False,
            'exclude_packages': [*getRange(mega_packages), 953, 954, 994, 1512],      # Mega & Gate packages
            'package_owned_ranges': [
                *all_l2_packages,
                [7907, 7909],                        # Extra combo packs created for this client. These packages are covered in the coupon group with group code '1063'
                [7912, 7912],                        # Extra combo packs created for this client. These packages are covered in the coupon group with group code '1063'
            ]
        },
        # globalagricultureacademy.in
        140: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testseries.theeverestacademy.in
        145: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.gammamathsacademy.com
        147: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1004, 1004],
                [1018, 1018]
            ]
        },
        # testseries.bigsadda.com
        149: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.tdarenwal.com
        150: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # drlokeshbali.com
        163: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # emplifyu.com
        168: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # onlinetest.gatesmashers.com
        169: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # studybharat.co.in
        174: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # realonlinetest.in
        177: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # partheducation.online
        181: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # englishbyrahulsir.com
        185: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # ugcnet.live
        186: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.bsiacademy.in
        188: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.smartprepindia.com
        189: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [9446, 9447],                               # Custom created package for the client (UG, PG)
                [9450, 9450],                               # Custom created package for the client (UG)
            ]
        },
        # dkgurututorial.in
        193: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.layer3education.com
        197: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.sagarbankingacademy.com
        198: {
            'allow_only_owned_packs': False,
            'exclude_packages': [940, 942, 946, 948, 949, 950, 959, 960, 970, 981, 982, 998, 1018, 1270, 1272, 1504, 1511, 2158, 2159, 2325, 2899, 3607, 3807, 8665, 10434],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testhub.tiaedu.in
        214: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [            # Client wants packages having 365 days validity only
                [938, 938], 
                [940, 940],
                [942, 942],
                [944, 944],
                [946, 946],
                [948, 948],
                [950, 950],
                [952, 952],
                [954, 954],
                [956, 956],
                [958, 958],
                [960, 960],
                [962, 962],
                [964, 964],
                [966, 966],
                [968, 968],
                [970, 970],
                [972, 972],
                [974, 974],
                [979, 979],
                [982, 982],
                [1489, 1489],
                [2159, 2159],
                [11887, 11888]
            ]
        },
        # onlinetest.warriorsdefenceacademy.com
        233: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [9448, 9449]                                # Client got these 2 packages exclusively created for himself to conduct an online test
            ]
        },
        # calcusindia.com
        257: {
            'allow_only_owned_packs': True,
            'exclude_packages': [937, 938, 939, 940, 941, 942, 943, 944, 945, 946, 947, 948, 949, 950, 951, 952, 953, 954, 955, 956, 957, 958, 959, 960, 961, 962, 963, 964, 965, 966, 967, 968, 969, 970, 971, 972, 973, 974, 978, 979, 989, 990, 991, 992, 993, 994, 995, 996, 997, 998, 999, 1000, 1001, 1002, 1003, 1004, 1005, 1270, 1271, 1272, 1488, 1489, 1490, 2157, 2158, 2159],
            'package_owned_ranges': [
                # Client wanted to show only L0 based packages on their portal. So I took the IDs of all the PT_1 & PT_2 pack_type having validity 30, 90, 180, 365
                # Client want premium package for 180 and 365 day validity.
                [1499, 1516], [2322, 2325], [7910, 7910], [1164, 1164]
            ]
        },
        # testseries.iitianschoice.com
        263: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1504, 1504],
                [1510, 1510],
                [1512, 1512],
                [3807, 3807]
            ]
        },
        # examdriller.in
        286: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # test.studygeeta.com
        308: {
            'allow_only_owned_packs': False,
            'exclude_packages': [938, 940, 942, 944, 946, 948, 950, 952, 954, 956, 958, 960, 962, 966, 968, 970, 974, 979, 982, 1489, 1499, 1500, 1502, 1503, 1504, 1505, 1506, 1507, 1508, 1510, 1511, 1512, 1513, 1514, 1515, 1516, 2159, 2322, 2323, 2324, 2325, 3807],
            'package_owned_ranges': None
        },
        # apexlibrary.in
        311: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testseries.thesmartskill.com
        321: {
            'allow_only_owned_packs': False,
            'exclude_packages': [939, 941, 945, 947, 949, 953, 955, 957, 961, 963, 967, 971],
            'package_owned_ranges': None
        },
        # onlinetest.mybrainworld.com
        329: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # exams.iprep.in
        369: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testseries.io
        380: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # app.onlinepcmb.com
        395: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [9471, 9471],           # Premium package 9 month validity. We haven't yet kept it in "premium_packages" as we are not promoting it for anyone and this client got created it for himself.
                *premium_packages
            ]
        },
        # testseries.studypoint360.com
        405: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),           # Client wanted to remove mega packages on their portal. So I took the IDs of all the mega package which are available in this portal
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # cevtest.com
        409: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [9573, 9573],
            ]
        },
        # livetestseries.com
        425: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [11894, 11897]
            ]
        },
        # onlinebankgyan.com
        427: {
            'allow_only_owned_packs': False,
            'exclude_packages': [2136, 2137, 2138, 2139, 2140, 2141, 2142, 2143, 2144],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testseries.rostrumlegal.com
        436: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),           # Client wanted to remove mega packages on their portal. So I took the IDs of all the mega package which are available in this portal
            'package_owned_ranges': None
        },
        # safaltadigital.com
        446: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testseries.learnatenigma.com
        456: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # ts.sindhuinternational.com	
        459: {
            'allow_only_owned_packs': False,
            'exclude_packages': [937, 939, 941, 943, 945, 947, 949, 951, 953, 955, 957, 959, 961, 963, 965, 967, 969, 971, 973, 978, 989, 990, 991, 992, 993, 994, 995, 996, 997, 998, 999, 1000, 1001, 1002, 1003, 1004, 1005, 1270, 1271, 1272, 1488, 1490, 2157, 2158, 11884, 11885],     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # tests.pracademy.co.in	
        490: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],     # Client doesn't want mega package
            'package_owned_ranges': [
                # Client wanted to show oonly packages which have 12months(365) validity
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [964, 964], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [982, 982], [1489, 1489], [2159, 2159]
            ]
        },
        # quantumlearning.club
        451: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # learnfromsita.com
        489: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],     # Client doesn't want mega package
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # test.isroacademy.com
        504: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],     # Client doesn't want mega package
            'package_owned_ranges': [
                # Client wanted to show oonly packages which have 12months(365) validity
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [964, 964], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [982, 982], [1489, 1489], [2159, 2159]
            ]
        },
        # examprep.vcoedutech.com
        505: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # edwaar.edugorilla.com
        515: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *exclusive_priviledged_client_package_range
            ]
        },
        # testbasket.in
        517: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # test.gyron.in
        522: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                [9574, 9581]
            ]
        },
        # solveinfinite.com
        548: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # examsnagari.in
        536: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # appscmaster.com
        555: {
            'allow_only_owned_packs': False,
            'exclude_packages': [937, 1271, 2322],
            'package_owned_ranges': None
        },
        # awareness.findmyclarity.in
        556: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Client only want 12months(365 days) validity packages
                [950, 950], [964, 964], [968, 968], [979, 979], [982, 982],
                # Custom combined L0s(Management + Foreign Education + IT Placement Papers + Skill, Aptitude and Language Test) package
                [11893, 11893]
            ]
        },
        # exam.campuscredentials.com
        558: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages,
                # Below are the custom L0 packages that were create on client's request
                [11871, 11879]
            ]
        },
        # easylearning.ind.in
        568: {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Only 365 days packages are allowed
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [964, 964], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [982, 982], [1489, 1489], [2159, 2159]
            ]
        },
        # bavanatradesedu.com
        606 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # onlineabhyas.com
        613: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': None
        },
        # examadda.edelta.in
        627: {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # testseries.angreziclub.com
        638 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Combo Pack: IT Placement Papers + Skill, Aptitude and Language Test
                [11880, 11883]
            ]
        },
        # practice.brillianlearn.com
        654 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Client only required 1 year package
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [982, 982], [1489, 1489], [2159, 2159],
                # 90 days and 1 Year premium package
                [2305, 2305], [1164, 1164]
            ]
        },
        # testseries.gameacademy.in
        680 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [10552, 10553, 10554, 10555, 10556],
            'package_owned_ranges': [
                *all_l2_packages_with_180_days_vlidity,
                [3304, 3306],
                [3491, 3491],
                [3520, 3520]
            ]
        },
        # no1academy.in
        682 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testprep24x7.com
        690 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # test-knowledgecafe.com
        695 : {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),     # Client doesn't want mega package
            'package_owned_ranges': None
        },
        # exam.studyathome.org
        672 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # onlinetest.studyplanet.net
        673 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *mega_packages,
                *all_l2_packages
            ]
        },
        # dishahub.com
        707 : {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),
            'package_owned_ranges': None
        },
        # mocktests.thecatalystz.com
        709 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [937, 939, 941, 943, 945, 947, 949, 951, 953, 955, 957, 959, 961, 965, 967, 969, 971, 973, 978, 981, 1488, 2157, 11884],     # Client doesn't want 30 days packages
            'package_owned_ranges': None
        },
        # ugcnettbr.talentblazer.in
        710 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [3807],     # Client doesn't want 180 days packages
            'package_owned_ranges': [
                # Client need packages with the validity of 30, 90 and 180 days
                [12357, 12359],
                [1504, 1504]       # Teaching package having 180 days validity
            ]
        },
        # exam.bhushanscience.com
        725 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Client only need L0 packages ('PT_1', 'PT_2') with the validity of 365 days
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [964, 964], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [982, 982], [1489, 1489], [2159, 2159], [11887, 11887]
            ]
        },
        # testseries.sibil.org
        740 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                # Client only need L0 packages ('PT_1', 'PT_2') with the validity of 365 days
                [938, 938], [940, 940], [942, 942], [944, 944], [946, 946], [948, 948], [950, 950], [952, 952], [954, 954], [956, 956], [958, 958], [960, 960], [962, 962], [962, 962], [964, 964], [966, 966], [968, 968], [970, 970], [972, 972], [974, 974], [979, 979], [1489, 1489], [2159, 2159], [11887, 11887]
            ]
        },
        # test.keystoneacademy.co
        741 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # omniscientexamprep.com
        747 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # practicemocks.com	
        761 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # upgradetutorials.in
        776 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # onlinegurukulam9.in
        779 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        789 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # onlinetest.vmastermindkids.co.in
        827 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # jobsaddainstitute.com
        833 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [981],     # Remove 30 days mega pack
            'package_owned_ranges': [
                *mega_packages
            ]
        },
        # pratiyogita.in
        843 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # gyanubhav.in
        851 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testgreeks.com
        868 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [953, 994, 1512, 954],
            'package_owned_ranges': [
                # Custom packages based on l2 exams
                [11901, 11924]
            ]
        },
        # fica.ind.in
        870 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # testseries.createcurve.com
        893 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # classmayfirst.com	
        937 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # sharpglobalschool.in
        979 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # test.4dcareer.com
        985 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # exampicks.com
        1032 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [         # Client wants packages having 365 days validity only
                [938, 938],
                [940, 940],
                [942, 942],
                [944, 944],
                [946, 946],
                [948, 948],
                [950, 950],
                [952, 952],
                [954, 954],
                [956, 956],
                [958, 958],
                [960, 960],
                [962, 962],
                [964, 964],
                [966, 966],
                [968, 968],
                [970, 970],
                [972, 972],
                [974, 974],
                [979, 979],
                [982, 982],
                [1164, 1164],
                [1489, 1489],
                [2159, 2159],
                [11887, 11887]
            ]
        },
        # learn.learncrew.org
        1053 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # manubrain.in
        1078 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *mega_packages
            ]
        },
        # competitive-exams.live
        1082 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testprep.ilrnu.com
        1110 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # alfaclasses.com
        1104 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # practice.meandmath.com
        1112 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # learnmitra.com
        1140 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # portal.myjobtrainer.com
        1158 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # coursenet.org
        1168 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # mytestprepschool.com
        1176 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # learningpointacademy.org.in
        1186 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *mega_packages,
                *all_l2_packages
            ]
        },
        # funnmath.com
        1198 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # centurytest.in
        1218 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # oacademy.co.in
        1234 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # exam.esuvidhakendra.online
        1292 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # mindcampusglobal.com
        1293 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages,
                *mega_packages
            ]
        },
        # testseries.listyaan.com
        1319 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *mega_packages,
                *all_l0_packages,
                *all_l2_packages
            ]
        },
        # successmitra.com
        1333 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # teachingwizard.in
        1340 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # mitramguru.in
        1358 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # rankindia.co.in
        1380 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # mockmantra.com
        1385 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # aakashglobalschools.com
        1407 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testseries.agradestudy.com
        1437 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # karmasyaeducation.com
        1455 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # mocktest.shoafatimagirlsintercollege.com
        1457 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # otw.co.in
        1462 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testprep.mycareerstream.com
        1479 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # myklassroom.in
        1507 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # pravitest.com
        1514 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # thegenius.co.in
        1521 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # exampaperbox.com
        1564 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # examforyou.co.in
        1573 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # azadonline.in
        1654 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # exam.myprepway.in
        1662 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [949, 998, 1500],    # Exclude management L0 package with validity 30, 90 and 180 days
            'package_owned_ranges': []
        },
        # vertexvidya.com
        1714 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *mega_packages,
                *all_l2_packages
            ]
        
        },
        # scoreka.com
        1787 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # toppergenix.com
        1816 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                 *premium_packages
            ]
        },
        # lillykidsprioritizelearningcourses.in
        1818 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # testportal.geoias.com
        1822 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                 *premium_packages
            ]
        },
        # preparetest.com
        1842 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # assess.skilltej.com
        1859 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # dishaayodhyaonline.com
        1894 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # examsce.lastexperts.com
        1897 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # geniuslearning.co.in  
        1908 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # meritbodhi.com
        1926 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # portal.araqsa.com
        1958 : {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),
            'package_owned_ranges': []
        },
        # examinstitute.in
        1984 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [*getRange(mega_packages), *getRange(all_l0_packages)],
            'package_owned_ranges': [
                *packages_with_180_and_90_days_vlidity
            ]
        },                   
        # assess.c2hire.com
        1992 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages,
                *premium_packages
            ]
        },
        # tayyariadda.com
        2003 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # kavala.app
        2017: {
            'allow_only_owned_packs': True,
            'exclude_packages': getRange(mega_packages),
            'package_owned_ranges': [
                *all_l2_packages_with_365_days_vlidity,
                # packages with 365 days validity
                [938, 938], 
                [940, 940], 
                [942, 942], 
                [944, 944], 
                [946, 946], 
                [948, 948], 
                [950, 950], 
                [952, 952], 
                [954, 954], 
                [956, 956], 
                [958, 958], 
                [960, 960], 
                [962, 962], 
                [964, 964], 
                [966, 966], 
                [968, 968], 
                [970, 970], 
                [972, 972], 
                [974, 974],
                [979, 979], 
                [1489, 1489], 
                [2159, 2159],
                [11888, 11888]    
            ]
        },
        # skill3m.com
        2018: {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # sarvagyaclasses.com
        2048 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # genicsnursing.com
        2063 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # lawexammentor.com
        2142 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # edu4all.co.in
        2145 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # toppersden.com
        2185 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # exambooster.in
        2235 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        #inspiringland.com
        2249 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        #test.physicsgurukul.com
        2250 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # winnerseries.quizway.in
        2257 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # paperkeeda.com
        2262 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # padhakupaathshala.com
        2271 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages_with_365_days_vlidity
            ]
        },
        # education.shankalp.in
        2286 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # bombayinstitutetestseries.com
        2298 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # abeducation.co.in
        2308 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # exams.medblog18.in
        2328 : {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),
            'package_owned_ranges': None
        },
        # bhaskaracharyasuccessacademy.com
        2378 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *premium_packages
            ]
        },
        # dwivediclasses.org
        2420 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # exams.careerandskillz.com
        2426 : {
            'allow_only_owned_packs': False,
            'exclude_packages': getRange(mega_packages),
            'package_owned_ranges': None
        },
        # jrstudycentre.com
        2427 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # innovativeschool.store
        2437 : {
            'allow_only_owned_packs': True,
            'exclude_packages': [],
            'package_owned_ranges': [
                [1907, 1946],
                [2356, 2362],
                [2500, 2503],
                [2505, 2505],
                [2658, 2659],
                [2702, 2702],
                [1006, 1017],
                [2727, 2731],
                [2736, 2738],
                [2743, 2744],
                [2769, 2771],
                [2775, 2775],
                [2787, 2788],
                [2889, 2897],
                [2913, 2913],
                [3082, 3088],
                [3226, 3227],
                [3229, 3229],
                [3378, 3379],
                [3446, 3450],
                [3454, 3456],
                [3461, 3462],
                [3487, 3489],
                [3503, 3504],
                [3605, 3605],
                [3621, 3621],
                [8406, 8406],
                [8408, 8408],
                [8433, 8441],
                [8447, 8448],
                [8450, 8451],
                [8457, 8465],
                [8467, 8468],
                [8470, 8470],
                [8479, 8479],
                [8646, 8646],
                [8741, 8741],
                [8786, 8786],
                [8864, 8864],
                [8884, 8884],
                [9212, 9219],
                [9307, 9307],
                [9397, 9397],
                [9417, 9417],
                [9946, 9946],
                [10134, 10135],
                [10357, 10358],
                [10598, 10620],
                [10623, 10625],
                [10629, 10630],
                [10647, 10649],
                [10658, 10659],
                [10697, 10700],
                [10904, 10906],
                [11010, 11010],
                [11330, 11330],
                [11354, 11354],
                [11547, 11548],
                [11608, 11608],
                [11632, 11632],
                [11820, 11821],
                *premium_packages
            ]
        },
        # namoics.com
        2534 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # learnocracy.in
        2575 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # r1vst.com
        2597 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # stepnext.org.in
        2639 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # onlinetests.aspirationsinstitute.com
        2674 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # mockeeda.in.net
        2716 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
            ]
        },
        # taiyaaree.com
        2723 : {
            'allow_only_owned_packs': False,
            'exclude_packages': [],
            'package_owned_ranges': [
                *all_l2_packages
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
        '8' : np_6_month_package_range,
        '9' : all_365_days_packages,
        '10' : all_l3_packages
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
    priviledge_client_packages = getRange(package_owners[priviledge_client_id]['package_owned_ranges'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            ##############################################################################################################################
            # Make sure that no extra package exists in eg_exam_packages not covered by all ranges defined here
            all_packages = []
            for po in package_owners.values():                                          # Add data from package owners
                all_packages.extend(getRange(po['package_owned_ranges']))
            all_packages.extend(exclusive_priviledged_client_packages)                  # Add data from "priviledged_client" defined packages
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
                if wlc['id'] == priviledge_client_id:
                    allowed_packages.extend(exclusive_priviledged_client_packages)
                    allowed_packages = list(filter(lambda x: x not in priviledged_client_exclude_packages, allowed_packages))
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
