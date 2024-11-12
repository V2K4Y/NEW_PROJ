import os, dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz
from tornado.web import escape


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def makeMetaTagDataForWL(l2_name, product_list, current_year, brand_name):
    number_of_product_listing = len(product_list)
    if not number_of_product_listing:
        return None
    
    all_product = ', '.join(product_list)
    product_list_with_l2_name = ''
    for product in product_list:
        product_list_with_l2_name += '%s %s %s,' % (l2_name, current_year, product)
        
    if number_of_product_listing == 1:
        dec_meta_tag = '''
            <meta name="description" content="Increase your efficiency with {brand_name}'s {l2_name} {all_product}. Check your chances of beating the {l2_name} Exam" />
            <meta name="keywords" content="{l2_name} {current_year},{l2_name} {current_year} Practice Tests,{l2_name} {current_year} Test Series,{l2_name} Exam Date,{l2_name} Vacancy,{l2_name} Exam {current_year},{l2_name} Quizzes,{l2_name} Syllabus." />
            '''.format(l2_name=l2_name, current_year=current_year, all_product=all_product, brand_name=brand_name)
    elif number_of_product_listing == 2:
        dec_meta_tag = '''
            <meta name="description" content="Prepare for the  {l2_name} {current_year} with our complete preparation resources. {all_product}, Quizzes and set yourself up for success in the exam." />
            <meta name="keywords" content="{l2_name} {current_year},{product_list_with_l2_name}{l2_name} Exam Date,{l2_name} Vacancy {current_year},{l2_name} Exam {current_year},{l2_name} Test Series {current_year},{l2_name} Quizzes,{l2_name} Syllabus {current_year},{l2_name} Admit Card {current_year}" />
            '''.format(l2_name=l2_name, current_year=current_year, all_product=all_product, product_list_with_l2_name = product_list_with_l2_name)
    elif number_of_product_listing == 3:
        dec_meta_tag = '''
            <meta name="description" content="{brand_name} offers a complete package for {l2_name} {current_year} preparation. Benefit from our comprehensive {all_product}, Quizzes designed to help you succeed. Prepare with us and set yourself up for success in the exam." />
            <meta name="keywords" content="{l2_name} {current_year},{product_list_with_l2_name}{l2_name} Exam Date,{l2_name} Vacancy {current_year},{l2_name} Exam {current_year},{l2_name} Test Series {current_year},{l2_name} Quizzes,{l2_name} Syllabus {current_year},{l2_name} Admit Card {current_year}" />
            '''.format(l2_name=l2_name, current_year=current_year, all_product=all_product, product_list_with_l2_name = product_list_with_l2_name, brand_name=brand_name)
    elif number_of_product_listing > 3:
        dec_meta_tag = '''
            <meta name="description" content="Prepare for {l2_name} with India's Best Online Test Series based on the latest pattern. Get {all_product}. Boost your Preparation with {brand_name}." />
            <meta name="keywords" content="{l2_name} {current_year},{product_list_with_l2_name}{l2_name} Exam Date,{l2_name} Vacancy {current_year},{l2_name} Exam {current_year},{l2_name} Test Series {current_year},{l2_name} Quizzes,{l2_name} Syllabus {current_year},{l2_name} Admit Card {current_year}" />
            '''.format(l2_name=l2_name, current_year=current_year, all_product=all_product, product_list_with_l2_name = product_list_with_l2_name, brand_name=brand_name)
    
    title_tag_content = "Crack the %s Exam: Your Path to Success!" % l2_name
    description_tag_content = "Prepare for the %s Exam %s with our %s & Quizzes. Gain an edge over the competition and boost your chances of success. Start your journey today with %s." % (l2_name, current_year, all_product, brand_name)
    meta_tag = '''
        <meta property="og:title" content="%s" />
        <meta property="og:description" content="%s" />
        <meta name="twitter:title" content="%s" />
        <meta name="twitter:description" content="%s" />
        ''' % (title_tag_content, description_tag_content, title_tag_content, description_tag_content)
        
    return "%s%s" % (dec_meta_tag, meta_tag)

async def generateSEOPageTitleOfL2Page(l2_name, product_list, current_year, brand_name):
    number_of_product_listing = len(product_list)
    if not number_of_product_listing:
        return None
    
    all_products = ', '.join(product_list)
    
    if number_of_product_listing == 1:
        seo_page_title_of_l2_page = "Get Exam-Ready for %s %s with %s's %s" % (l2_name, current_year, brand_name, all_products)
    elif number_of_product_listing == 2:
        seo_page_title_of_l2_page = "Get Exam-Ready for %s %s with %s's %s" % (l2_name, current_year, brand_name, all_products)
    elif number_of_product_listing == 3:
        seo_page_title_of_l2_page = "Crack the %s  %s: %s" % (l2_name, current_year, all_products)
    else:
        seo_page_title_of_l2_page = "Boost Your %s Exam %s Score with %s's %s" % (l2_name, current_year, brand_name, all_products)
    
    return seo_page_title_of_l2_page

async def main(): 
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    whitelabel_priviledge_client_id = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateTotalCountOfPackagesAndCourses.py';"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        # Get all clients id
        db_result_wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

        for client in db_result_wl_clients :
            optional_join_conditions_q, optional_select_q = '', ''
            if client['id'] == whitelabel_priviledge_client_id:
                optional_join_conditions_q = '''
                    LEFT JOIN eg_book_details AS BD ON BD.l2_id = L2.ID AND BD.flipkart_pod_status
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.l2_id = L2.ID AND PIP.active
                    '''
                optional_select_q = ', COUNT(DISTINCT(BD.ID)) AS count_books, COUNT(DISTINCT(PIP.ID)) AS count_pi'
                
            q = '''
                SELECT L2.ID, L2.exam_name AS l2_name, COUNT(DISTINCT(ETM.ID)) count_tests %s, COUNT(DISTINCT(VC.ID)) AS count_video_courses, COUNT(DISTINCT(EBC.ID)) AS count_ebook_courses, COUNT(DISTINCT(LCC.ID)) AS count_live_class_courses
                FROM eg_exams AS L2
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                LEFT JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                LEFT JOIN eg_tests AS L5 ON L5.section_ID = LL4.ID
                LEFT JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID AND ((ETM.visibility = 9 AND ETM.origin_wl_id = $1) OR (ETM.origin_wl_id = $2))
                %s
                LEFT JOIN eg_video_courses AS VC ON VC.l2_id = L2.ID AND VC.active AND VC.origin_wl_id = $2
                LEFT JOIN eg_ebook_courses AS EBC ON EBC.l2_id = L2.ID AND EBC.active AND EBC.origin_wl_id = $2
                LEFT JOIN eg_live_class_courses AS LCC ON LCC.l2_id = L2.ID AND LCC.active AND LCC.origin_wl_id = $2
                WHERE L2.level = 2
                GROUP BY L2.ID
                ORDER BY L2.ID;
                ''' % (optional_select_q, client['id'], client['id'], optional_join_conditions_q)
            db_result_packages_or_courses_count = await connection.fetch(q, whitelabel_priviledge_client_id, client['id'])
            
            # Get Brand Name of client
            q = 'SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = $2;'
            brand_name = await connection.fetchval(q, client['id'], 'name_brand')
            
            if db_result_packages_or_courses_count is not None:
                empty_l2_exam_ids, final_meta_tag_data, final_seo_page_title_of_l2 = [], [], []
                for data in db_result_packages_or_courses_count:
                    product_list = []
                    exam_wise_product_count = [data['count_tests'], data['count_video_courses'], data['count_ebook_courses'], data['count_live_class_courses']]
                    # Checking priviledge client as we don not provide Books and PI to clients
                    if client['id'] == whitelabel_priviledge_client_id:
                        exam_wise_product_count.extend([data['count_books'], data['count_pi']])
                        if data['count_tests']:
                            product_list.append("Test Series")
                        if data['count_books']:
                            product_list.append("Books")
                        if data['count_video_courses']:
                            product_list.append("Video Course")
                        if data['count_ebook_courses']:
                            product_list.append("eBook")
                        if data['count_live_class_courses']:
                            product_list.append("Live Class Courses")
                        if data['count_pi']:
                            product_list.append("Mock Interviews")
                        all_meta_tag = await makeMetaTagDataForWL(data['l2_name'], product_list, cron_start_date.year, brand_name)
                        # Structure the meta_tag_data as per the schema
                        updated_meta_data = {
                            'html_meta_string' : all_meta_tag
                        }
                        final_meta_tag_data.append([data['id'], escape.json_encode(updated_meta_data)])
                        seo_title_of_l2_page = await generateSEOPageTitleOfL2Page(data['l2_name'], product_list, cron_start_date.year, brand_name)
                        final_seo_page_title_of_l2.append([data['id'], seo_title_of_l2_page])
                        
                    if (not any(exam_wise_product_count)):
                        # Checking exams having 0 product count
                        empty_l2_exam_ids.append(data['id'])
                if len(final_meta_tag_data):
                    print("Updating meta tag of Priviledge Client.")
                    async with connection.transaction():
                        # Update meta tag from subscription table
                        q = "UPDATE eg_%s_exam_subscription SET meta_tag_data = $2 WHERE ID = $1;" % client['id']
                        await connection.executemany(q, final_meta_tag_data)
                
                if len(final_seo_page_title_of_l2):
                    print("Updating SEO Page Title of L2 Page for Priviledge Client.")
                    async with connection.transaction():
                        # Update Title from Exam table
                        q = "UPDATE eg_exams SET seo_page_title = $2 WHERE ID = $1;"
                        await connection.executemany(q, final_seo_page_title_of_l2)

                # List used to store all empty exams ids to delete from subscription table
                empty_exam_ids_to_delete = []
                if empty_l2_exam_ids:
                    empty_exam_ids_to_delete.extend(empty_l2_exam_ids)
                        
                q = '''
                    SELECT ARRAY_AGG(ID)
                    FROM eg_%s_exam_subscription
                    WHERE ID NOT IN (
                        SELECT DISTINCT (L1.ID)
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    ) AND LEVEL = 1;
                    ''' % (client['id'], client['id'])
                empty_l1_exam_ids = await connection.fetchval(q)

                if empty_l1_exam_ids:
                    empty_exam_ids_to_delete.extend(empty_l1_exam_ids)

                q = '''
                    SELECT ARRAY_AGG(ID)
                    FROM eg_%s_exam_subscription
                    WHERE ID NOT IN (
                        SELECT DISTINCT(L0.ID)
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        LEFT JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        WHERE LL1.ID IS NOT NULL
                    ) AND LEVEL = 0;
                    ''' % (client['id'], client['id'])
                empty_l0_exam_ids = await connection.fetchval(q)
                
                if empty_l0_exam_ids:
                    empty_exam_ids_to_delete.extend(empty_l0_exam_ids)

                if empty_exam_ids_to_delete:
                    async with connection.transaction():
                        # Removing empty exams from subscription table
                        q = '''
                            DELETE FROM eg_%s_exam_subscription 
                            WHERE ID IN (
                                SELECT DISTINCT (ID)
                                FROM eg_exams
                                WHERE ID = ANY($1::INT[]) AND date_created < NOW() - INTERVAL '5 DAY'
                            );
                            ''' % client['id']
                        await connection.execute(q, empty_exam_ids_to_delete)

                print(">>> Updated exam visibility for %s." % client['domain'])

        # Update the cron last run date
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())