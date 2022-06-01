import asyncio, asyncpg

from tornado.web import escape
import dotenv, os

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

SOURCE_DB_PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
SOURCE_DB_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (SOURCE_DB_PG_CONFIG['user'], SOURCE_DB_PG_CONFIG['pass'],SOURCE_DB_PG_CONFIG['host'], SOURCE_DB_PG_CONFIG['port'], SOURCE_DB_PG_CONFIG['database'])

TARGET_DB_USER = 'edugorilla_user'
TARGET_DB_PASS = '86dd9737af8b48ee144ebc767b81f574518c13d09d556f10f4b2c729527a1aa9'
TARGET_DB_HOST = 'del-me-spawn-2.c6xeo6e0wsc5.ap-south-1.rds.amazonaws.com'
TARGET_DB_NAME = 'edugorilla_db_wl_test'
TARGET_DB_PORT = 5432

TARGET_DB_PG_CONFIG = {
    'user': TARGET_DB_USER,
    'pass': TARGET_DB_PASS,
    'host': TARGET_DB_HOST,
    'database': TARGET_DB_NAME,
    'port': TARGET_DB_PORT
}
TARGET_DB_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (TARGET_DB_PG_CONFIG['user'], TARGET_DB_PG_CONFIG['pass'],TARGET_DB_PG_CONFIG['host'], TARGET_DB_PG_CONFIG['port'], TARGET_DB_PG_CONFIG['database'])


################################################################################################################
async def main():
    source_db_pool = await asyncpg.create_pool(SOURCE_DB_PG_CONFIG['dsn'], min_size=1, max_size=1)
    target_db_pool = await asyncpg.create_pool(TARGET_DB_PG_CONFIG['dsn'], min_size=1, max_size=1)

    l5_ids_and_l4_id_mapping = {89240: 49621, 89180: 49621, 89242: 49621, 89236: 49621, 89243: 49621, 89255: 49621, 89187: 49621, 89245: 49621, 89223: 49621, 89234: 49621, 89227: 49621, 89229: 49621, 89235: 49621, 89247: 49621, 89244: 49621, 89231: 49621, 89237: 49621, 89221: 49621, 89233: 49621, 89238: 49621, 89248: 49621, 89246: 49621, 89253: 49621, 89239: 49621, 89250: 49621, 89252: 49621, 89249: 49621, 89184: 49621, 89251: 49621, 89241: 49621, 89254: 49621, 89186: 49621, 89225: 49621, 89182: 49621, 86619: 49622, 86621: 49622, 86620: 49622, 86624: 49622, 86625: 49622, 83895: 49622, 86626: 49622, 86623: 49622, 86622: 49622, 79183: 49623, 79184: 49623, 79185: 49623, 79186: 49623, 79187: 49623, 79188: 49623, 79189: 49623, 79528: 49623, 79190: 49623, 79191: 49623, 79192: 49623, 79193: 49623, 79194: 49623, 79197: 49623, 79195: 49623, 79196: 49623, 91036: 49624, 91035: 49624, 91037: 49624, 91025: 49624, 91026: 49624, 91030: 49624, 91031: 49624, 91029: 49624, 91032: 49624, 91033: 49624, 91034: 49624, 91027: 49624, 91038: 49624, 91024: 49624, 91022: 49624, 91023: 49624, 91028: 49624, 79057: 49625, 79043: 49625, 79044: 49625, 79045: 49625, 79118: 49625, 79046: 49625, 79047: 49625, 79048: 49625, 79049: 49625, 79050: 49625, 79055: 49625, 79051: 49625, 79052: 49625, 79053: 49625, 79054: 49625, 79056: 49625, 88953: 49626, 88960: 49626, 88965: 49626, 88954: 49626, 88956: 49626, 88957: 49626, 88958: 49626, 88955: 49626, 88959: 49626, 88961: 49626, 88998: 49626, 89009: 49626, 89016: 49626, 88962: 49626, 88964: 49626, 88967: 49626, 89013: 49626, 89017: 49626, 88968: 49626, 89018: 49626, 88996: 49626, 88999: 49626, 89002: 49626, 89008: 49626, 89014: 49626, 89015: 49626, 89003: 49626, 89005: 49626, 89007: 49626, 89010: 49626, 89011: 49626, 89012: 49626, 89274: 49627, 89270: 49627, 89268: 49627, 89277: 49627, 89275: 49627, 89278: 49627, 89262: 49627, 89256: 49627, 89257: 49627, 89279: 49627, 89273: 49627, 89263: 49627, 89276: 49627, 89258: 49627, 89265: 49627, 89281: 49627, 89271: 49627, 89259: 49627, 89272: 49627, 89269: 49627, 89266: 49627, 89261: 49627, 89280: 49627, 89264: 49627, 89267: 49627, 89260: 49627, 48021: 49629, 48022: 49629, 48023: 49629, 54858: 49629, 55721: 49629, 10587: 49629, 10590: 49629, 54958: 49629, 20308: 49629, 55626: 49629, 10591: 49629, 19856: 49629, 10589: 49629, 55244: 49629, 19009: 49631, 19011: 49631, 19018: 49631, 51334: 49631, 51339: 49631, 51333: 49631, 49734: 49631, 49739: 49631, 49742: 49631, 49721: 49631, 49722: 49631, 49723: 49631, 49757: 49631, 49762: 49631, 49763: 49631, 49749: 49631, 49751: 49631, 49753: 49631, 60737: 49633, 60740: 49633, 60742: 49633, 60832: 49633, 60833: 49633, 60834: 49633, 88868: 49635, 88869: 49635, 88870: 49635, 88871: 49635, 88872: 49635, 88873: 49635, 88874: 49635, 88875: 49635, 88876: 49635, 88877: 49635, 90297: 49635, 90298: 49635, 90299: 49635, 90300: 49635, 90301: 49635, 90302: 49635, 90303: 49635, 90304: 49635, 90305: 49635, 90306: 49635, 90307: 49635, 90308: 49635, 90309: 49635, 90310: 49635, 90311: 49635, 90312: 49635, 90313: 49635, 90314: 49635, 90315: 49635, 90316: 49635, 61918: 49637, 61801: 49637, 61777: 49637, 61853: 49637, 61997: 49637, 54259: 49637, 54289: 49637, 34351: 49637, 34333: 49637, 31012: 49637, 53985: 49637, 53984: 49637, 53980: 49637, 53982: 49637, 53981: 49637}

    print('Fetching data from source DB')
    async with source_db_pool.acquire() as connection:
        q = '''
            SELECT ID, test_name, qdata, answer, sol_passage, sect_data, duration, section_id
            FROM eg_tests
            WHERE ID = ANY($1::INT[])
            '''
        db_result_eg_tests_data = await connection.fetch(q, list(l5_ids_and_l4_id_mapping.keys()))
        q = '''
            SELECT ID, lang_supported, test_submitted_count, test_free, visibility, origin_source, origin_wl_id, popularity, date_created, last_updated, custom_features, has_passage, has_sol_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test
            FROM eg_test_meta
            WHERE ID = ANY($1::INT[])
            '''
        db_result_eg_test_meta_data = await connection.fetch(q, list(l5_ids_and_l4_id_mapping.keys()))
    
    print('Creating DS for eg_test_meta table')
    final_eg_test_meta_table_data = dict()
    for row in db_result_eg_test_meta_data:
        final_eg_test_meta_table_data[row['id']] = [row['lang_supported'], row['test_submitted_count'], row['test_free'], row['visibility'], row['origin_source'], row['origin_wl_id'], row['popularity'], row['date_created'], row['last_updated'], row['custom_features'], row['has_passage'], row['has_sol_passage'], row['qp_percent'], row['qp_count'], row['last_date_qp_activity'], row['qc_completed'], row['qc_pass_count'], row['last_date_qc_pass_activity'], row['qc_review_completed'], row['qc_review_pass_count'], row['last_date_qc_review_pass_activity'], row['qc_review_fail_count'], row['last_date_qc_review_fail_activity'], row['test_qc_pass'], row['last_date_marks_updated'], row['total_question_count'], row['topic_wise_test']]

    print('Importing Data')
    async with target_db_pool.acquire() as connection:
        async with connection.transaction():
            for row in db_result_eg_tests_data:
                print('  |__ L4 id "%s" >>>> L5 id "%s"' % (row['id'], l5_ids_and_l4_id_mapping[row['id']]))
                q = "INSERT INTO eg_tests(test_name, qdata, answer, sol_passage, sect_data, duration, section_id) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING ID;"
                target_l5_id = await connection.fetchval(q, row['test_name'], row['qdata'], row['answer'], row['sol_passage'], row['sect_data'], row['duration'], l5_ids_and_l4_id_mapping[row['id']])

                q = "INSERT INTO eg_test_meta(ID, lang_supported, test_submitted_count, test_free, visibility, origin_source, origin_wl_id, popularity, date_created, last_updated, custom_features, has_passage, has_sol_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28);"
                await connection.execute(q, target_l5_id, *final_eg_test_meta_table_data[row['id']])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())