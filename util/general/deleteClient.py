from dotenv import load_dotenv
import os, shutil
import asyncpg
import asyncio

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


async def deleteTestCreatedByClient(connection, client_id):
    if client_id == int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
        return False

    L5_test_ids = []
    q = 'SELECT ID FROM eg_test_meta WHERE origin_wl_id = $1;'
    test_ids_created_by_client = await connection.fetch(q, client_id)
    L5_test_ids = [_['id'] for _ in test_ids_created_by_client]

    # We are adding extra query for getting L5 id as meta data of some tests added by client is not available in 'eg_test_meta' table.
    q = '''
        SELECT L5.ID
        FROM eg_tests AS L5
        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
        WHERE L4.origin_wl_id = $1 AND L5.ID != ALL($2::INT[]);
        '''
    test_ids_with_section = await connection.fetch(q, client_id, L5_test_ids)
    if test_ids_with_section:
        for _ in test_ids_with_section:
            L5_test_ids.append(_['id'])

    if len(L5_test_ids):
        # Delete the test traces for all whitelabel clients
        q = "DELETE FROM eg_%s_ranker WHERE test_id = ANY($1::INT[]);" % client_id
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_%s_test_session WHERE test_id = ANY($1::INT[]);" % client_id
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_%s_user_report WHERE test_id = ANY($1::INT[]);" % client_id
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_%s_report_question WHERE test_id = ANY($1::INT[]);" % client_id
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_%s_classroom_assistance_open_tests WHERE ID = ANY($1::INT[]);" % client_id
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_%s_question_input_analytics WHERE test_id = ANY($1::INT[]);"  % client_id
        await connection.execute(q, L5_test_ids)
        # Delete test
        q = "DELETE FROM eg_test_meta WHERE ID = ANY($1::INT[]);"
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_temp_test_to_solve_passage_conflict WHERE ID = ANY($1::INT[]);"
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_all_imports WHERE l5_id = ANY($1::INT[]);"
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = ANY($1::INT[]);"
        await connection.execute(q, L5_test_ids)
        q = "DELETE FROM eg_tests WHERE ID = ANY($1::INT[]);"
        await connection.execute(q, L5_test_ids)

async def deleteSectionMapping(connection, client_id):
    q = "SELECT ID FROM eg_sections WHERE origin_wl_id = $1 AND level = 3;"
    db_result_l3_section_ids = await connection.fetch(q, client_id)
    if db_result_l3_section_ids is None:
        return
    l3_section_ids = [_['id'] for _ in db_result_l3_section_ids]

    q = "DELETE FROM eg_l3_id_package_map WHERE l3_id = ANY($1::INT[]);"
    await connection.execute(q, l3_section_ids)
    q = "DELETE FROM eg_l3_tag_name_mapping WHERE l3_id = ANY($1::INT[]);"
    await connection.execute(q, l3_section_ids)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    client_id = None      # Should be changed according to requirement.
    global_tables_with_client_references = [
        "eg_sections",
        "eg_test_meta",
        "eg_zoom_scheduled_live_classes",
        "eg_coupon_group_payment_temp_session",
        "eg_coupon_group_payments",
        "eg_payment_webhook_temp_session",
        "eg_notification_messages",
        "eg_global_users",
        "eg_global_user_assigned_clients",
        "eg_current_news_meta",
        "eg_current_affairs",
        "eg_cached_data_per_portal",
        "eg_android_app_packages",
        "all_wl_client_payment_transactions",
        "eg_all_imports",
        "eg_quiz_meta",
        "eg_global_tracking_allot_new_coupons",
        "eg_tracking_whitelabel_allowed_features_toggle",
        "eg_firebase_notification_data",
        "eg_firebase_notification_log",
        "eg_affiliate_client_revenue_relationship"
    ]
    local_client_tables = [
        "exam_subscription",
        "section_subscription",
        "test_subscription",
        "usermeta",
        "exam_package_wl_client",
        "login_session",
        "test_session",
        "user_report",
        "report_question",
        "ranker",
        "coupons",
        "payment_temp_session",
        "payment_transactions",
        "user_id_package_map",
        "signup_temp_session",
        "offline_payment_session",
        "user_groups",
        "test_schedules",
        "test_schedule_l5_map",
        "classroom_assistance_open_tests",
        "group_user_map",
        "offers",
        "offer_package_map",
        "quiz_session",
        "quiz_report",
        "quiz_ranker",
        "question_input_analytics",
        "question_quality_check_tracking",
        "question_question_pass_tracking",
        "user_fcm_token_mapping",
        "users"
    ]
    if client_id == int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
        print(">>> Please check client ID and proceed")
        return False

    async with pool.acquire() as connection:
        q = "SELECT COUNT(1) FROM eg_whitelabel_clients WHERE ID = $1"
        db_result_client = await connection.fetchval(q, client_id)
        if not db_result_client:
            print(">>> Client does not exists")
            return

        async with connection.transaction():
            await deleteSectionMapping(connection, client_id)
            await deleteTestCreatedByClient(connection, client_id)

            # Deleting client's all local tabls
            for local_table_name in local_client_tables:
                q = 'DROP TABLE IF EXISTS eg_%s_%s CASCADE;' % (client_id, local_table_name)
                await connection.execute(q)

            # Deleting reference of table "eg_android_app_packages"
            q = 'DELETE FROM eg_android_app_package_versions WHERE app_package_id IN (SELECT ID FROM eg_android_app_packages WHERE origin_wl_id = $1);'
            await connection.execute(q, client_id)

            # Deleting client's references from global tables
            for global_table_name in global_tables_with_client_references:
                q = 'DELETE FROM %s WHERE origin_wl_id = $1;' % global_table_name
                await connection.execute(q, client_id)

            # Deleting from tables
            for main_table in ["eg_whitelabel_client_features", "eg_whitelabel_client_meta"]:
                q = 'DELETE FROM %s WHERE client_id = $1;' % main_table
                await connection.execute(q, client_id)

            # Deleting from main table
            q = 'DELETE FROM eg_whitelabel_clients WHERE ID = $1;'
            await connection.execute(q, client_id)
    eg_hosttable_prefix_hashed = client_id + 251994
    whitelabel_client_media_path = "../../%s/%s" % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed)
    l2_single_page_description_path = "../../%s/%s" % (os.getenv('L2_SINGLE_PAGE_DESCRIPTION_PATH'), client_id)
    for dir_path in [whitelabel_client_media_path, l2_single_page_description_path]:
        if os.path.exists(dir_path):
            shutil.rmtree(dir_path)
    print("Client successfully deleted")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())