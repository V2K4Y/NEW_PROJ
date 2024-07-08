import os
from dotenv import load_dotenv
import asyncpg, asyncio, csv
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    duplicate_client_course_records = {
        '1' :  [    # (Client-Duplicate)
                146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 176, 695, 698, 714,
                716, 832, 840, 848, 849, 855, 856, 1130, 1131, 1132, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1144, 1145, 1146, 1147, 1153, 1156, 1158, 1365, 1366, 1367, 1481, 1482,
                1486, 1499, 1500, 1502, 1505, 1509, 1514, 54096, 54100, 54101, 54102, 54105, 54106, 54107, 54108, 82230, 83769, 83771
            ],
        '2' : [     # (School-Duplicate)
                444, 446, 447, 450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463, 464, 465, 466, 467, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477, 478, 479, 554, 555, 557, 558, 559,
                560, 561, 562, 564, 565, 566, 568, 570, 571, 574, 575, 576, 577, 578, 579, 580, 581, 582, 697, 700, 701, 702, 711, 835, 836, 837, 841, 842, 843, 844, 845, 846, 847, 850, 853, 854, 857, 1155,
                1157, 1159, 1306, 1307, 1348, 1349, 1350, 1351, 1352, 1353, 1354, 1355, 1356, 1357, 1358, 1359, 1360, 1363, 1364, 1487, 1488, 1489, 1490, 1491, 1492, 1493, 1494, 1495, 1496, 1497, 1498, 1501,
                1503, 1504, 1506, 1510, 1511, 1515, 1516, 1517, 1518, 1519, 1520, 1521, 1522, 1523, 1524, 1526, 1527, 1528, 1530, 1531, 1532, 1533, 1534, 1535, 1536, 1540, 1543, 1548, 1549, 1553, 1555, 1556,
                1557, 1561, 1562, 1565, 1568, 1571, 1574, 1575, 1576, 1579, 1580, 1583, 1584, 1586, 1587, 1589, 1590, 1591, 1592, 1593, 1594, 1596, 1597, 1598, 1599, 1600, 1601, 2186, 2187, 2188, 2189, 2190,
                2191, 2192, 2193, 2195, 2196, 2197, 2198, 2199, 2200, 2201, 2202, 2203, 2204, 2205, 2206, 2207, 2208, 2209, 2210, 2211, 2212, 2213, 2214, 2215, 2216, 2217, 2218, 2219, 2223, 2224, 2225, 2226,
                2227, 2228, 2229, 2232, 2233, 2234, 2235, 2236, 2237, 2238, 2239, 2240, 2241, 2242, 2243, 2244, 2245, 2246, 2248, 2249, 2250, 2251, 2253, 2254, 2255, 2256, 2257, 2258, 2259, 2260, 2261, 2262,
                2264, 2265, 2266, 2267, 2268, 2269, 2270, 2271, 2272, 2463, 2464, 2465, 2466, 2467, 2468, 2469, 2470, 2471, 2472, 2473, 2474, 2475, 2476, 2477, 2478, 2479, 2480, 2482, 2483, 2484, 2485, 2486,
                2487, 2488, 2489, 2490, 2491, 2493, 2494, 2495, 2497, 2498, 2499, 2500, 2501, 2502, 2503, 2504, 2505, 2506, 3036, 3037, 3040, 3285, 3286, 3287, 3288, 3290, 3291, 3292, 3293, 3295, 3296, 3297,
                3298, 3299, 3300, 3301, 3302, 3303, 3304, 3305, 3306, 3307, 3308, 3309, 3310, 3311, 3312, 3313, 3314, 3315, 3316, 3317, 3318, 3319, 3320, 3321, 3323, 3324, 3325, 3404, 3405, 3406, 3407, 3409,
                3410, 3411, 3412, 3413, 3483, 3484, 3485, 3486, 3488, 3489, 3490, 3491, 3492, 3495, 3496, 3497, 3499, 3540, 3543, 3544, 3545, 3546, 3547, 3548, 3549, 3550, 3551, 3552, 3553, 3554, 3558, 3559,
                3562, 3563, 3564, 3565, 3568, 3569, 3570, 3573, 3574, 3575, 3764, 3765, 3766, 3767, 3768, 3769, 3770, 3771, 3772, 3773, 3774, 3776, 3777, 3778, 3780, 3781, 3890, 3891, 3894, 3895, 3896, 4108,
                4212, 4213, 4214, 4527, 4528, 4537, 4607, 4677, 4678, 4822, 4823, 4824, 4826, 4833, 4837, 4838, 4839, 4841, 4842, 4843, 4983, 5271, 5354, 5497, 5499, 5500, 5501, 5502, 5503, 5504, 5505, 5506,
                5651, 5653, 5862, 5945, 5946, 5947, 5950, 5953, 5954, 5955, 6032, 6037, 6040, 6041, 6043, 6046, 6195, 6197, 6199, 6411, 6412, 6413, 6414, 6419, 6420, 6422, 6423, 6563, 6564, 6566, 6568, 6569,
                6572
            ]
    }

    # Encode list of duplicated video courses
    duplicate_client_course_records['1'] = escape.json_encode(duplicate_client_course_records['1'])
    duplicate_client_course_records['2'] = escape.json_encode(duplicate_client_course_records['2'])

    async with pool.acquire() as connection:
        # Save client key value data in csv which needs to be update with EduGorilla video course ids
        q = '''
            SELECT client_id, meta_key, meta_value
            FROM eg_whitelabel_client_features
            WHERE meta_key = $1 AND meta_value = ANY($2::TEXT[]) AND client_id IN (
                SELECT client_id 
                FROM eg_whitelabel_client_features 
                WHERE meta_key = $3
            );'''
        db_result_video_course_enabled_with_dulicates = await connection.fetch(q, 'ft_allow_video_course', ['1', '2'], 'ft_duplicate_video_course')
        with open('video_course_feature_enabled_with_dulicates.csv', 'w') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(['Client ID', 'Feature Key', 'Value'])
            writer.writerows([[_['client_id'], _['meta_key'], _['meta_value']] for _ in db_result_video_course_enabled_with_dulicates])
        print("Old video course feature key value data dumped in 'video_course_feature_enabled_with_dulicates.csv' file successfully.")            

        # Update video course feature key value with list of client dulicated video course ids
        async with connection.transaction():
            for key, value in duplicate_client_course_records.items():
                q = '''
                    UPDATE eg_whitelabel_client_features
                    SET meta_value = $1
                    WHERE meta_key = $2 AND meta_value = $3 AND client_id IN (
                        SELECT client_id 
                        FROM eg_whitelabel_client_features 
                        WHERE meta_key = $4
                    );'''
                await connection.execute(q, value, 'ft_allow_video_course', key, 'ft_duplicate_video_course')

            q = '''
                UPDATE eg_whitelabel_client_features
                SET meta_value = $1
                WHERE meta_key = $2 AND client_id NOT IN (
                    SELECT client_id 
                    FROM eg_whitelabel_client_features 
                    WHERE meta_key = $3
                );'''
            await connection.execute(q, "", 'ft_allow_video_course', 'ft_duplicate_video_course')         # Save empty string as meta value.
            # Remove the 'ft_duplicate_video_course' key as it is no longer needed.
            q = '''
                DELETE FROM eg_whitelabel_client_features
                WHERE meta_key = $1;
                '''
            await connection.execute(q, 'ft_duplicate_video_course')
    print(">>> Clients with duplicated video courses 'ft_allow_video_course' key value updated with list of video course ids successfully.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())