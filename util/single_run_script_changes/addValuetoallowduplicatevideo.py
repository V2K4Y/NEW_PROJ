import os
from dotenv import load_dotenv
import asyncpg, asyncio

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
    
    client_ids = [
            103, 134, 143, 272, 304, 354, 359, 389, 412, 431, 439, 477, 583, 584, 585, 606, 668, 685, 699, 704, 713, 771, 809, 818, 843, 864, 867, 870, 881, 890, 921, 932, 943, 951, 953, 958, 963, 967,
            973, 980, 986, 1002, 1022, 1030, 1035, 1065, 1068, 1075, 1079, 1090, 1104, 1107, 1110, 1122, 1133, 1141, 1146, 1149, 1153, 1158, 1167, 1183, 1185, 1187, 1190, 1209, 1211, 1213, 1217, 1224,
            1227, 1229, 1241, 1257, 1268, 1274, 1278, 1295, 1304, 1307, 1308, 1315, 1326, 1330, 1333, 1340, 1348, 1355, 1357, 1360, 1361, 1374, 1396, 1405, 1409, 1413, 1416, 1417, 1422, 1428, 1430,
            1451, 1454, 1466, 1469, 1481, 1484, 1507, 1512, 1517, 1521, 1523, 1524, 1529, 1533, 1536, 1541, 1544, 1553, 1566, 1571, 1573, 1578, 1580, 1582, 1586, 1590, 1593, 1598, 1600, 1610, 1616,
            1621, 1622, 1626, 1628, 1629, 1631, 1635, 1644, 1645, 1650, 1652, 1655, 1656, 1660, 1671, 1676, 1677, 1678, 1680, 1689, 1691, 1694, 1704, 1722, 1728, 1732, 1734, 1739, 1740, 1749, 1755,
            1756, 1761, 1775, 1777, 1781, 1786, 1787, 1791, 1793, 1799, 1802, 1812, 1817, 1831, 1834, 1838, 1840, 1850, 1851, 1858, 1859, 1860, 1861, 1869, 1879, 1881, 1882, 1887, 1893, 1900, 1908,
            1924, 1933, 1942, 1946, 1952, 1953, 1956, 1960, 1980, 1984, 1990, 1991, 1992, 2013, 2015, 2019, 2022, 2042, 2048, 2050, 2054, 2062, 2064, 2067, 2069, 2070, 2076, 2083, 2086, 2087, 2091,
            2099, 2101, 2108, 2109, 2126, 2127, 2128, 2136, 2137, 2138, 2139, 2141, 2145, 2156, 2158, 2166, 2173, 2175, 2188, 2197, 2200, 2202, 2206, 2207, 2212, 2215, 2219, 2220, 2223, 2231, 2232,
            2236, 2240, 2245, 2250, 2251, 2252, 2261, 2262, 2273, 2276, 2278, 2283, 2290, 2291, 2295, 2298, 2301, 2303, 2317, 2322, 2306, 2309, 2310, 2322, 2326, 2331, 2352, 2358, 2372, 2376, 2378,
            2386, 2396, 2397, 2400, 2406, 2412, 2413, 2425, 2437, 2449, 2466, 2471, 2478, 2491, 2500, 2501, 2527, 2535, 2542
        ]
    school_ids = [979, 932, 1407]
    async with pool.acquire() as connection:
        async with connection.transaction():
            data = [[client_id, "ft_duplicate_video_course", "1"] for client_id in client_ids]
            # Insert duplicate_video features into eg_general_configurations_data
            q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES($1, $2, $3);"
            await connection.executemany(q, data)
           
            data = [[school_id, "ft_duplicate_video_course", "2"] for school_id in school_ids]
            # Insert duplicate_video features into eg_general_configurations_data
            q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES($1, $2, $3);"
            await connection.executemany(q, data)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())