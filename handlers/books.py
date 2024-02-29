import re
from os import getenv
from collections import OrderedDict
from tornado.web import escape
from datetime import datetime, timezone

from . import services
from .base import (BaseHandler, userLevel8)


class ChapterQualityCheckData(BaseHandler):
    @userLevel8
    async def get(self):
        book_id = int(self.get_argument('book_id'))
        return_ds = dict()

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT ID AS chapter_id FROM eg_book_data WHERE book_id = $1;"
            res = await connection.fetch(q, book_id)
            chapter_ids = [chapter_detail['chapter_id'] for chapter_detail in res]

            q = '''
                SELECT BD.ID AS chapter_id, BD.test_id, BD.chapter_name, BQC.ID AS qc_id, BQC.qc_date::TEXT, BQC.passed_qc_review_fail_date::TEXT, BQC.status, EU.user_name AS qc_username, EURF.user_name AS passed_qc_review_fail_username 
                FROM eg_book_chapter_quality_check_tracking AS BQC 
                INNER JOIN eg_book_data AS BD ON BD.id = BQC.chapter_id 
                INNER JOIN eg_1_users AS EU ON EU.ID = BQC.qc_user_id
                LEFT JOIN eg_1_users AS EURF ON EURF.ID = BQC.passed_qc_review_fail_user_id
                WHERE  BD.ID = ANY($1::int[])
                ORDER BY BQC.ID DESC;
                '''
            qc_details = await connection.fetch(q, chapter_ids)

        for qc_detail in qc_details:
            if qc_detail['test_id'] not in return_ds:
                return_ds[qc_detail['test_id']] = {
                    'qc_id': qc_detail['qc_id'],
                    'chapter_id': qc_detail['chapter_id'],
                    'chapter_name': qc_detail['chapter_name'],
                    'qc_username': qc_detail['qc_username'],
                    'qc_date': qc_detail['qc_date'],
                    'passed_qc_review_fail_username': qc_detail['passed_qc_review_fail_username'],
                    'passed_qc_review_fail_date': qc_detail['passed_qc_review_fail_date'],
                    'status': qc_detail['status']
                }
        return self.write_api_response(return_ds)

    @userLevel8
    async def post(self):
        action = self.get_argument('action', None)

        if action == "chapter_quality_check":
            '''
            This action is used to set qc status (QC Pass or QC Fail) of book's chapter.
            '''
            qc_type = self.get_argument('qc_type')

            if qc_type == 'pass':
                chapter_id = int(self.get_body_argument('chapter_id'))

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_book_chapter_quality_check_tracking (chapter_id, qc_user_id) 
                            VALUES ($1, $2) 
                            RETURNING ID;
                            '''
                        qc_id = await connection.fetchval(q, chapter_id, self.current_user)

                return_ds = {
                    'id': qc_id,
                    'qc_user_name': self.current_user_name
                }
                return self.write_api_response(return_ds)

            elif qc_type == 'fail':
                qc_id = int(self.get_body_argument('qc_id'))

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_book_chapter_quality_check_tracking
                            SET status = $1, passed_qc_review_fail_user_id = $2, passed_qc_review_fail_date = NOW() at time zone 'utc'
                            WHERE ID = $3;
                            '''
                        await connection.execute(q, None, self.current_user, qc_id)

                return_ds = { 'passed_qc_review_fail_user_name': self.current_user_name }
                return self.write_api_response(return_ds)

        else:
            return self.write_api_response("", False, "Invalid request!")

class ManageBookDetails(BaseHandler):
    @userLevel8
    async def get(self):
        action = self.get_argument('action')
        if action == "get_book_activities_history":
            '''
            This action is used to get the list of those users who have downloaded the book.
            '''
            book_id = int(self.get_argument('book_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.user_name, TBD.date_created::TEXT, TBD.activity_type::INTEGER
                    FROM eg_tracking_testseries_book_project_activities AS TBD
                    INNER JOIN eg_1_users AS EU ON EU.ID = TBD.user_id
                    WHERE TBD.book_id = $1
                    ORDER BY TBD.date_created DESC;
                    '''
                download_history = await connection.fetch(q, book_id)

            response_ds = [[row['user_name'], row['activity_type'], row['date_created']] for row in download_history]
            return self.write_api_response(response_ds)

        else:
            return self.write_api_response("Access denied!")

    @userLevel8
    async def post(self):
        action = self.get_argument('action', None)
        if action is not None:
            if action == "save_book_details":
                '''
                This action is used to save the Book Details of any particular book
                '''
                book_id = self.get_body_argument('book_id', None)     # If we regenerate any book then the book id will be stored here.
                origin_book_id_for_cloning = self.get_body_argument('origin_book_id_for_cloning', None)     # If we clone any book then the origin book id will be stored here.
                test_url =  self.get_body_argument('test_url')
                isbn =  self.get_body_argument('isbn')
                book_lang = int(self.get_body_argument('book_lang'))
                edition =  self.get_body_argument('edition')
                orig_price =  float(self.get_body_argument('orig_price', 0))
                curr_price =  float(self.get_body_argument('curr_price', 0))
                orig_price_hard_cover = self.get_body_argument('orig_price_hard_cover', None)
                orig_price_hard_cover = float(orig_price_hard_cover) if orig_price_hard_cover else orig_price_hard_cover
                curr_price_hard_cover = self.get_body_argument('curr_price_hard_cover', None)
                curr_price_hard_cover = float(curr_price_hard_cover) if curr_price_hard_cover else curr_price_hard_cover
                orig_price_ebook = self.get_body_argument('orig_price_ebook', None)
                orig_price_ebook = float(orig_price_ebook) if orig_price_ebook else orig_price_ebook
                curr_price_ebook = self.get_body_argument('curr_price_ebook', None)
                curr_price_ebook = float(curr_price_ebook) if curr_price_ebook else curr_price_ebook
                book_title =  self.get_body_argument('book_title')
                book_subtitle =  self.get_body_argument('book_subtitle')
                book_volume =  int(self.get_body_argument('book_volume', 0))
                cover_page_data =  self.get_body_argument('cover_page_data')
                extra_book_details =  self.get_body_argument('extra_book_details')
                about_the_exam =  self.get_body_argument('about_the_exam')
                l1_name =  self.get_body_argument('l1_name')
                created_files =  self.get_body_argument('created_files')
                status =  int(self.get_body_argument('status', 0))
                book_type =  int(self.get_body_argument('book_type'))
                tagged_l2_ids =  self.get_body_argument('tagged_l2_ids', None)
                l2_id = int(re.findall("/tests/(.*)/", test_url)[0])
                isbn = isbn if isbn else None
                '''
                Here we use the origin_book_id_for_cloning variable for cloning functionality of the book.
                If origin_book_id_for_cloning is not None, it means the current request is for cloning the book.
                '''
                if origin_book_id_for_cloning is not None:
                    origin_book_id_for_cloning = int(origin_book_id_for_cloning)
                if book_id is not None:
                    book_id = int(book_id)

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        if book_id is not None:
                            if isbn is not None:
                                q = 'SELECT COUNT(1) FROM eg_book_details WHERE isbn = $1 AND ID != $2;'
                                is_isbn_exist = await connection.fetchval(q, isbn, book_id)
                                if is_isbn_exist:
                                    return self.write_api_response("", False, "ISBN is already exist. Please insert Unique ISBN!")

                            q = 'SELECT l2_id FROM eg_book_details WHERE ID = $1;'
                            database_saved_l2_id = await connection.fetchval(q, book_id)
                            if database_saved_l2_id != l2_id:
                                q = 'DELETE FROM eg_book_data WHERE book_id = $1;'
                                await connection.execute(q, book_id)

                            q = '''
                                UPDATE eg_book_details SET 
                                test_url = $1, isbn = $2, edition = $3, orig_price = $4, book_title = $5, book_subtitle = $6, cover_page_data = $7, about_the_exam = $8, l1_name = $9, created_files = $10, status = $11, book_type = $12, book_volume = $13, l2_id = $14, curr_price = $15, extra_book_details = $17, orig_price_hard_cover = $18, curr_price_hard_cover = $19, orig_price_ebook = $20, curr_price_ebook = $21, book_lang = $22
                                WHERE ID = $16;
                                '''                                
                            await connection.execute(q, test_url, isbn, edition, orig_price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, created_files, status, book_type, book_volume, l2_id, curr_price, book_id, extra_book_details, orig_price_hard_cover, curr_price_hard_cover, orig_price_ebook, curr_price_ebook, book_lang)
                        else:
                            if isbn is not None:
                                q = 'SELECT COUNT(1) FROM eg_book_details WHERE isbn = $1;'
                                is_isbn_exist = await connection.fetchval(q, isbn)
                                if is_isbn_exist:
                                    return self.write_api_response("", False, "ISBN is already exist. Please insert Unique ISBN!")

                            if origin_book_id_for_cloning:
                                q = 'SELECT about_the_exam FROM eg_book_details WHERE ID = $1;'
                                db_result_about_the_exam = await connection.fetchval(q, origin_book_id_for_cloning)

                                if db_result_about_the_exam:
                                    origin_about_the_exam = escape.json_decode(db_result_about_the_exam)

                                    about_the_exam = escape.json_decode(about_the_exam)
                                    if origin_about_the_exam.get('content'):
                                        about_the_exam['content'] = origin_about_the_exam.get('content')
                                    about_the_exam = escape.json_encode(about_the_exam)

                            q = '''
                                INSERT INTO eg_book_details 
                                    (test_url, isbn, edition, orig_price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, created_files, status, book_volume, l2_id, book_type, curr_price, extra_book_details, orig_price_hard_cover, curr_price_hard_cover, orig_price_ebook, curr_price_ebook, origin_book_id_for_cloning, book_lang) 
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
                                RETURNING ID;
                                '''
                            book_id = await connection.fetchval(q, test_url, isbn, edition, orig_price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, created_files, status, book_volume, l2_id, book_type, curr_price, extra_book_details, orig_price_hard_cover, curr_price_hard_cover, orig_price_ebook, curr_price_ebook, origin_book_id_for_cloning, book_lang)

                            if origin_book_id_for_cloning:
                                q = '''
                                    INSERT INTO eg_book_data (book_id, section_name, test_id, chapter_name, last_l3_updated_date, supported_lang, chapter_serial)
                                        SELECT $2, section_name, test_id, chapter_name, last_l3_updated_date, supported_lang, chapter_serial
                                        FROM eg_book_data
                                        WHERE book_id = $1;
                                    '''
                                await connection.execute(q, origin_book_id_for_cloning, book_id)

                        if tagged_l2_ids is not None:
                            tagged_l2_ids = escape.json_decode(tagged_l2_ids)
                            book_id_and_l2_id_mapping = []
                            for tagged_l2_id in tagged_l2_ids:
                                book_id_and_l2_id_mapping.append([int(book_id), tagged_l2_id])
                            async with self.settings['pool'].acquire() as connection:
                                async with connection.transaction():
                                    q = '''
                                        INSERT INTO eg_book_id_and_exam_id_mapping(book_id, exam_id) 
                                        VALUES($1, $2)
                                        ON CONFLICT DO NOTHING;
                                        '''
                                    await connection.executemany(q, book_id_and_l2_id_mapping)

                                    q = '''
                                        DELETE FROM eg_book_id_and_exam_id_mapping 
                                        WHERE book_id = $1 AND exam_id != ALL($2::INT[]);
                                        '''
                                    await connection.execute(q, book_id, tagged_l2_ids)
                        else:
                            async with self.settings['pool'].acquire() as connection:
                                async with connection.transaction():                                    
                                    q = 'DELETE FROM eg_book_id_and_exam_id_mapping WHERE book_id = $1;'
                                    await connection.execute(q, book_id)

                return self.write_api_response(book_id)

            elif action == "save_book_project_activities_tracking":
                '''
                Create a record of user who has downloaded the book.
                '''
                book_id = int(self.get_body_argument('book_id'))
                activity_type = int(self.get_body_argument('activity_type'))
                async with self.settings['pool'].acquire() as connection:
                    q = "INSERT INTO eg_tracking_testseries_book_project_activities (book_id, user_id, activity_type) VALUES ($1, $2, $3)"
                    await connection.execute(q, book_id, self.current_user, activity_type)
                return self.write_api_response(1)


class ManageBookOperations(BaseHandler):
    async def get(self):
        BOOK_PROJECT_KEY = getenv('BOOK_PROJECT_KEY')
        API_KEY = self.get_argument('API_KEY', None)

        if API_KEY != BOOK_PROJECT_KEY:
            return self.write_api_response('', False, 'UnAuthorized')

        action = self.get_argument('action', None)
        if action is not None:
            if action == 'get_book_details':
                '''
                This action is used to get the Book details of any book
                This Api get Book details by using book_id OR by using book_title, book_subtitle, edition
                '''
                book_id = self.get_argument('book_id', None)
                book_title = self.get_argument('book_title', None)
                book_subtitle = self.get_argument('book_subtitle', None)
                edition = self.get_argument('edition', None)
                book_volume = self.get_argument('book_volume', None)

                response_ds = dict()

                optional_q = list(); optional_q_args = list()
                if book_id is not None:
                    book_id = int(book_id)
                    q = 'ID = $%s' %(len(optional_q)+1)
                    optional_q.append(q); optional_q_args.append(book_id)
                elif None not in [book_title, book_subtitle, edition, book_volume]:
                    book_volume = int(book_volume)
                    q = "book_title = $%s AND book_subtitle = $%s AND edition = $%s AND book_volume = $%s" %(len(optional_q)+1, len(optional_q)+2, len(optional_q)+3, len(optional_q)+4)
                    optional_q.append(q); optional_q_args.extend([book_title, book_subtitle, edition, book_volume])
                else:
                    return self.write_api_response(response_ds, False)

                # Merge the cases
                optional_q = ' AND '.join(optional_q)

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ID, test_url, isbn, edition, orig_price::FLOAT, curr_price::FLOAT, orig_price_hard_cover::FLOAT, curr_price_hard_cover::FLOAT, orig_price_ebook::FLOAT, curr_price_ebook::FLOAT,
                            book_title, book_subtitle, book_volume, cover_page_data, book_lang, about_the_exam, l1_name, all_img_links, created_files,
                            date_created::TEXT, status, total_pages_in_book, all_merged_pdf_files, info_last_updated::TEXT, content_last_updated::TEXT, book_type, extra_book_details 
                        FROM eg_book_details 
                        WHERE %s
                        ''' %(optional_q)
                    db_result_book_details = await connection.fetchrow(q, *optional_q_args)

                    q = '''
                        SELECT exam_id FROM eg_book_id_and_exam_id_mapping
                        WHERE book_id = $1;
                        '''
                    db_result_tagged_l2 = await connection.fetch(q, book_id)

                tagged_exam_ids = None
                if db_result_tagged_l2:
                    tagged_exam_ids = [_['exam_id'] for _ in db_result_tagged_l2]

                if db_result_book_details is not None:
                    response_ds = {
                        'book_id': db_result_book_details['id'],
                        'test_url': db_result_book_details['test_url'],
                        'isbn': db_result_book_details['isbn'],
                        'edition': db_result_book_details['edition'],
                        'orig_price': db_result_book_details['orig_price'],
                        'curr_price': db_result_book_details['curr_price'],
                        'orig_price_hard_cover': db_result_book_details['orig_price_hard_cover'],
                        'curr_price_hard_cover': db_result_book_details['curr_price_hard_cover'],
                        'orig_price_ebook': db_result_book_details['orig_price_ebook'],
                        'curr_price_ebook': db_result_book_details['curr_price_ebook'],
                        'book_title': db_result_book_details['book_title'],
                        'book_subtitle': db_result_book_details['book_subtitle'],
                        'book_volume': db_result_book_details['book_volume'],
                        'l1_name': db_result_book_details['l1_name'],
                        'created_files': db_result_book_details['created_files'],
                        'date_created': db_result_book_details['date_created'],
                        'status': db_result_book_details['status'],
                        'book_lang': db_result_book_details['book_lang'],
                        'cover_page_data': '',
                        'about_the_exam': '',
                        'all_img_links': '',
                        'total_pages_in_book': db_result_book_details['total_pages_in_book'],
                        'all_merged_pdf_files': '',
                        'info_last_updated': db_result_book_details['info_last_updated'],
                        'content_last_updated': db_result_book_details['content_last_updated'],
                        'book_type': db_result_book_details['book_type'],
                        'extra_book_details': db_result_book_details['extra_book_details'],
                        'tagged_exam_ids': tagged_exam_ids
                    }
                    if db_result_book_details['cover_page_data'] != "":
                        response_ds['cover_page_data'] = escape.json_decode(db_result_book_details['cover_page_data'])
                    if db_result_book_details['about_the_exam'] != "":
                        response_ds['about_the_exam'] = escape.json_decode(db_result_book_details['about_the_exam'])
                    if db_result_book_details['all_img_links'] != "":
                        response_ds['all_img_links'] = escape.json_decode(db_result_book_details['all_img_links'])
                    if db_result_book_details['all_merged_pdf_files'] is not None:
                        response_ds['all_merged_pdf_files'] = escape.json_decode(db_result_book_details['all_merged_pdf_files'])

                return self.write_api_response(response_ds)

            elif action == "get_generation_queue":
                '''
                This action is used to get the queue of those book ids which are waiting or in-progress.
                '''
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                            VALUES($1, $2)
                            ON CONFLICT(meta_key) DO UPDATE
                            SET meta_value = $2;
                            '''
                        await connection.execute(q, 'last_ping_project_everest_server', str(datetime.utcnow().replace(tzinfo=timezone.utc)))

                    q = "SELECT book_id, regenerate_code::INTEGER, enable_shuffling, generate_images FROM eg_book_queue ORDER BY ID ASC;"
                    db_result_queue_data = await connection.fetch(q)

                response_ds = [[_['book_id'], _['regenerate_code'], _['enable_shuffling'], _['generate_images']] for _ in db_result_queue_data]
                return self.write_api_response(response_ds)

            elif action == 'get_book_list':
                '''
                This action is used to get the Book List
                '''
                book_status = self.get_argument('book_status', None)
                book_lang = self.get_argument('book_lang', None)
                export_book_data = self.get_argument('export_book_data', False)
                optional_q, optional_q_args = [], []
                optional_join = ''
                response_ds = []
                if book_status:
                    optional_q.append('EBD.status = $%s' % (len(optional_q_args) + 1))
                    optional_q_args.append(int(book_status))
                if book_lang:
                    optional_q.append('EBD.book_lang = $%s' % (len(optional_q_args) + 1))
                    optional_q_args.append(int(book_lang))

                conditional_group_by = ''
                if export_book_data:
                    optional_join ='''
                        INNER JOIN eg_exams AS L2 ON L2.ID = EBD.l2_id
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                        '''
                    conditional_select = ', L0.exam_name AS l0_name, L1.exam_name AS l1_name, EBD.l2_id, L2.exam_name AS l2_name, EBD.test_url'
                    conditional_group_by = ', L0.exam_name, L1.exam_name, EBD.l2_id, L2.exam_name'
                else:
                    conditional_select = '''
                        , EBD.book_volume, EBD.orig_price_hard_cover::FLOAT, EBD.curr_price_hard_cover::FLOAT, EBD.orig_price_ebook::FLOAT,
                        EBD.curr_price_ebook::FLOAT, EBD.date_created::TEXT, EBD.all_merged_pdf_files, EBD.info_last_updated::TEXT,
                        EBD.content_last_updated::TEXT
                        '''
                optional_q = ' AND '.join(optional_q)
                mod_optional_q = "WHERE %s" % optional_q if optional_q else ""

                q = '''
                    SELECT EBD.ID AS book_id, EBD.isbn, EBD.book_title, EBD.book_subtitle, EBD.edition, EBD.orig_price::FLOAT, EBD.curr_price::FLOAT, EBD.book_lang, EBD.cover_page_data, EBD.all_img_links, EBD.status, (ARRAY_AGG(ETTBPA.date_created ORDER BY ETTBPA.date_created DESC))[1] AS last_book_generated_date, EBD.total_pages_in_book %s
                    FROM eg_book_details AS EBD 
                    LEFT JOIN eg_tracking_testseries_book_project_activities AS ETTBPA ON ETTBPA.book_id = EBD.ID AND ETTBPA.activity_type = 2
                    %s
                    %s
                    GROUP BY EBD.ID %s
                    ORDER BY EBD.ID DESC;
                    ''' % (conditional_select, optional_join, mod_optional_q, conditional_group_by)
                async with self.settings['pool'].acquire() as connection:
                        book_list = await connection.fetch(q, *optional_q_args)

                        if export_book_data:
                            q = 'SELECT ID, tag_name_1 FROM eg_l3_tags;'
                            db_result_l3_tags = await connection.fetch(q)

                if export_book_data:
                    l3_tag_id_and_name_mapping = {_['id']: _['tag_name_1'] for _ in db_result_l3_tags}
                    book_status_map = {
                        '0': 'Not Generated',
                        '1': 'In Progress',
                        '2': 'Created',
                        '3': 'Failed',
                        '4': 'In Queue',
                        '5': 'Render after Docx Submission'
                    }
                    for book_details in book_list:
                        all_img_links = escape.json_decode(book_details['all_img_links'])
                        cover_page_data = escape.json_decode(book_details['cover_page_data'])
                        last_updated_time = book_details['last_book_generated_date'].strftime('%Y-%m-%d %I:%M:%S %p') if book_details['last_book_generated_date'] is not None else None

                        book_lang_full_name = self.settings['languages_supported'][str(book_details['book_lang'])]['fullname']
                        chapter_distribution = cover_page_data.get('chapter_distribution', {})
                        book_status = book_status_map[str(book_details['status'])]
                        cover_page_image_link = 'https://testseriesbooksproject.edugorilla.com/%s' % all_img_links.get('cover_page_image') if all_img_links.get('cover_page_image') else ''
                        back_page_image_link = 'https://testseriesbooksproject.edugorilla.com/%s' % all_img_links.get('back_page_image_path') if all_img_links.get('back_page_image_path') else ''

                        book_detail = OrderedDict()
                        book_detail['Book ID'] = book_details['book_id']
                        book_detail['L0 Name'] = book_details['l0_name']
                        book_detail['L1 Name'] = book_details['l1_name']
                        book_detail['L2 ID'] = book_details['l2_id']
                        book_detail['L2 Name'] = book_details['l2_name']
                        book_detail['Test Url'] = book_details['test_url']
                        book_detail['Front Cover'] = cover_page_image_link
                        book_detail['Back Cover'] = back_page_image_link
                        book_detail['Book Status'] = book_status
                        book_detail['Book Language'] = book_lang_full_name
                        book_detail['ISBN'] = '' if not book_details['isbn'] else book_details['isbn']
                        book_detail['Book Title'] = '' if not book_details['book_title'] else book_details['book_title']
                        book_detail['Book Subtitle'] = '' if not book_details['book_subtitle'] else book_details['book_subtitle']
                        book_detail['After Book Subtitle'] = cover_page_data.get('after_book_subtitle','')
                        book_detail['Edition'] = book_details['edition']
                        book_detail['Last Updated Date'] = last_updated_time
                        book_detail['Original Price'] = book_details['orig_price']
                        book_detail['Current Price'] = book_details['curr_price']
                        book_detail['Total Pages In Book'] = '' if not book_details['total_pages_in_book'] else book_details['total_pages_in_book']

                        for tag_id in l3_tag_id_and_name_mapping:
                            book_detail[l3_tag_id_and_name_mapping[tag_id]] = chapter_distribution.get(str(tag_id), 0)

                        response_ds.append(book_detail)
                else:
                    for book_row in book_list:
                        all_merged_pdf_files, all_img_links, cover_page_data = dict(), dict(), dict()
                        if book_row['all_merged_pdf_files'] not in [None, '']:
                            all_merged_pdf_files = escape.json_decode(book_row['all_merged_pdf_files'])
                        if book_row['all_img_links'] not in [None, '']:
                            all_img_links = escape.json_decode(book_row['all_img_links'])
                        if book_row['cover_page_data'] not in [None, '']:
                            cover_page_data = escape.json_decode(book_row['cover_page_data'])
                        book_details = {
                            'book_id': book_row['book_id'],
                            'isbn': book_row['isbn'],
                            'book_title': book_row['book_title'],
                            'book_subtitle': book_row['book_subtitle'],
                            'book_volume': book_row['book_volume'],
                            'edition': book_row['edition'],
                            'orig_price': book_row['orig_price'],
                            'curr_price': book_row['curr_price'],
                            'orig_price_hard_cover': book_row['orig_price_hard_cover'],
                            'curr_price_hard_cover': book_row['curr_price_hard_cover'],
                            'orig_price_ebook': book_row['orig_price_ebook'],
                            'curr_price_ebook': book_row['curr_price_ebook'],
                            'book_lang': book_row['book_lang'],
                            'cover_page_data': cover_page_data,
                            'all_img_links': all_img_links,
                            'date_created': book_row['date_created'],
                            'status': book_row['status'],
                            'total_pages_in_book': book_row['total_pages_in_book'],
                            'all_merged_pdf_files': all_merged_pdf_files,
                            'info_last_updated': book_row['info_last_updated'],
                            'content_last_updated': book_row['content_last_updated']
                        }
                        response_ds.append(book_details)
                return self.write_api_response(response_ds)

            elif action == 'get_book_data':
                '''
                This action is used to get the Book Data of any particular Book ID
                '''
                book_id = self.get_argument('book_id', None)
                if book_id is not None:
                    book_id = int(book_id)

                    async with self.settings['pool'].acquire() as connection:
                        q = "SELECT extra_book_details FROM eg_book_details WHERE ID = $1;"
                        book_extra_details = await connection.fetchval(q, book_id)
                        q = "SELECT test_id, section_name, chapter_name, supported_lang, test_sections, extra_chapter_details FROM eg_book_data WHERE book_id = $1 ORDER BY chapter_serial;"
                        book_test_data_list = await connection.fetch(q, book_id)
                        test_id_section_map = {_['test_id']: _['test_sections'] for _ in book_test_data_list}
                        book_test_json_data = await services.dump_book_test_data_json.dumpTestJsonData(connection, test_id_section_map, escape.json_decode(book_extra_details))

                    response_ds = [[_['test_id'],_['section_name'],_['chapter_name'],book_test_json_data[_['test_id']],[_['supported_lang']], _['extra_chapter_details']] for _ in book_test_data_list]

                    return self.write_api_response(response_ds)

            elif action == 'get_test_sections':
                test_id_lang_code_map = escape.json_decode(self.get_body_argument('test_id_lang_code_map'))
                book_id = self.get_body_argument('book_id', None)
                test_ids = [int(test_id[0]) for test_id in test_id_lang_code_map]
                temp_test_id_lang_code_map = dict()
                for item in test_id_lang_code_map:
                    temp_test_id_lang_code_map[item[0]]= item[1]
                test_id_sec_map = dict()
                '''
                The Structure of test_id_sec_map is :
                {
                    "test_id": {
                        "sec_id": "sec_name",
                        "sec_id": "sec_name", ...
                    }, ...
                }
                '''
                async with self.settings['pool'].acquire() as connection:
                    q = 'SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::INT[]);'
                    db_res_qdata = await connection.fetch(q, test_ids)

                for row in db_res_qdata:
                    test_id_sec_map[row['id']] = dict()
                    for sec in escape.json_decode(row['qdata'])['sec_details']:
                        test_id_sec_map[row['id']][sec['sec_id']] = sec['sec_name'][temp_test_id_lang_code_map[str(row['id'])]]
                return self.write_api_response(test_id_sec_map)

            elif action == 'get_selected_chapter_list':
                '''
                This action is used to get the Book Data of any particular Book ID
                '''
                book_id = int(self.get_argument('book_id'))
                if book_id is not None:
                    async with self.settings['pool'].acquire() as connection:
                        q = 'SELECT book_type FROM eg_book_details WHERE ID = $1'
                        book_type = await connection.fetchval(q, book_id)

                    if book_type == 1:
                        conditional_select = 'L3.section_name AS orig_l3_name'
                    elif book_type == 2:
                        conditional_select = 'L4.section_name AS orig_l4_name'

                    response_ds = dict()
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT EBD.ID AS chapter_id, L4.parent_id as l3_id, %s, EBD.section_name, EBD.test_id, L5.test_name AS orig_l5_name, EBD.chapter_name AS book_l5_name, EBD.generate_status, EBD.test_sections, EBD.extra_chapter_details
                            FROM eg_book_data AS EBD
                            INNER JOIN eg_tests AS L5 ON L5.ID = EBD.test_id
                            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                            WHERE book_id = $1
                            ORDER BY chapter_serial;
                            ''' % conditional_select
                        book_test_data_list = await connection.fetch(q, book_id)
                        response_ds = []
                    for test_data_row in book_test_data_list:
                        records = {
                            "test_id": test_data_row['test_id'],
                            'chapter_id': test_data_row['chapter_id'],
                            'l3_id': test_data_row['l3_id'],
                            'book_sec_name': test_data_row['section_name'],
                            'orig_l5_name': test_data_row['orig_l5_name'],
                            'book_l5_name': test_data_row['book_l5_name'],
                            'generate_status': test_data_row['generate_status'],
                            'selected_test_sections': test_data_row['test_sections'],
                            'extra_chapter_details': test_data_row['extra_chapter_details']
                        }
                        if book_type == 1:
                            records['orig_l3_name'] = test_data_row['orig_l3_name']
                        else:
                            records['orig_l4_name'] = test_data_row['orig_l4_name']
                        response_ds.append(records)
                    return self.write_api_response(response_ds)

            elif action == 'get_l5_topic_list':
                '''
                This action is used to get the list of topic ids which are used in that L5
                '''
                l5_id = int(self.get_argument('l5_id'))
                lang_id = self.get_argument('lang_id')
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT COUNT(DISTINCT EGQTM.que_topic_id) AS total_tag_in_l5, (ARRAY_AGG(( EGQTM.que_topic_id, EGQT.tag_name, (EGQT.article_data_%s IS NOT NULL), (EGQT.article_pdf_file IS NOT NULL) )))[1] AS topic_data
                        FROM eg_global_question_tag_mapping AS EGQTM
                        INNER JOIN eg_global_question_tags AS EGQT ON EGQT.ID = EGQTM.que_topic_id
                        WHERE l5_id = $1
                        GROUP BY l5_id;
                        ''' % lang_id
                    db_result_topic_details = await connection.fetchrow(q, l5_id)

                response_ds = dict()
                if not db_result_topic_details:
                    return self.write_api_response('', False, 'You can not select this Test because this test have not any topic.')

                if db_result_topic_details['total_tag_in_l5'] > 1:
                    return self.write_api_response('', False, 'You can not select this Test because this test covers more than 1 topic.')

                response_ds = {
                    db_result_topic_details['topic_data'][0]: db_result_topic_details['topic_data'][1:]
                }

                return self.write_api_response(response_ds)

            elif action == 'get_article_data':
                '''
                This action is used to get the article of any topic id
                '''
                tag_id = int(self.get_argument('tag_id'))
                lang_id = self.get_argument('lang_id')
                article_type = self.get_argument('article_type')
                response_ds = dict()
                async with self.settings['pool'].acquire() as connection:
                    # article_type deside that article is in form of pdf or article data if article in form of pdf than it value is 1 other wise 0
                    if article_type == '1':
                        q = "SELECT tag_name, article_pdf_file FROM eg_global_question_tags WHERE ID = $1;"
                    else:
                        q = "SELECT tag_name, article_data_%s AS article_data FROM eg_global_question_tags WHERE ID = $1;" %  lang_id
                    db_result_article_data = await connection.fetchrow(q, tag_id)
                
                if db_result_article_data == None:
                    return self.write_api_response(response_ds)
                
                if article_type == '1':
                    response_ds['tag_name'] = db_result_article_data['tag_name']
                    response_ds['article_pdf_file'] = None
                    if db_result_article_data['article_pdf_file']:
                        articl_pdf_url = escape.json_decode(db_result_article_data['article_pdf_file']).get(lang_id)
                        if articl_pdf_url:
                            response_ds['article_pdf_file'] = "%s/%s" % (self.eg_hosttable_meta['fqdn'], escape.json_decode(db_result_article_data['article_pdf_file'])[lang_id])
                else:
                    response_ds['tag_name'] = db_result_article_data['tag_name']
                    response_ds['article_data'] = db_result_article_data['article_data']
                    
                return self.write_api_response(response_ds)

            elif action == 'get_l3_tags':
                response_ds = dict()
                async with self.settings['pool'].acquire() as connection:
                    q = 'SELECT ID, tag_name_1, tag_name_2 FROM eg_l3_tags;'
                    db_result_l3_tags = await connection.fetch(q)
                if db_result_l3_tags:
                    response_ds = {_['id']: [_['tag_name_1'], _['tag_name_2']] for _ in db_result_l3_tags}
                return self.write_api_response(response_ds)

            elif action == 'get_book_chapter_list':
                '''
                This action is used to get section name, test id and supported language of all tests of a book.
                '''
                book_id = int(self.get_body_argument('book_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT section_name, test_id, supported_lang
                        FROM eg_book_data
                        WHERE book_id = $1
                        ORDER BY chapter_serial;
                        '''
                    book_chapter_list = await connection.fetch(q, book_id)

                response_ds = [[chapter_details['section_name'], chapter_details['test_id'], chapter_details['supported_lang']] for chapter_details in book_chapter_list]

                return self.write_api_response(response_ds)
            
            elif action == 'get_access_token_for_dropbox':
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    dropbox_project_everest_folder_access_token = await connection.fetchval(q, 'dropbox_project_everest_folder_access_token')
                return self.write_api_response(dropbox_project_everest_folder_access_token)

            return self.write_api_response('', False, 'Invalid data!')

    async def post(self):
        BOOK_PROJECT_KEY = getenv('BOOK_PROJECT_KEY')
        API_KEY = self.get_argument('API_KEY', None)

        if API_KEY != BOOK_PROJECT_KEY:
            return self.write_api_response('', False, 'UnAuthorized')

        action = self.get_argument('action', None)

        if action == "save_book_id_in_generation_queue":
            '''
                This action is used to insert the book id with regenerate code.
                There are two types of regenerate code are available,
                    0 : It means which book id is inserted with this code only newly added chapters are generated.
                    1 : It means which book id is inserted with this code all chapters are generated. 
            '''
            book_id = self.get_body_argument('book_id', None)
            regenerate_code = int(self.get_body_argument('regenerate_code', 0))
            enable_shuffling = self.get_body_argument('enable_shuffling') == 'True'
            generate_images = True if self.get_body_argument('generate_images', None) == 'True' else None
            if book_id is not None:
                book_id = int(book_id)
                async with self.settings['pool'].acquire() as connection:
                    # If Book ID already exists then we will not add Book ID. 
                    q = '''
                        INSERT INTO eg_book_queue (book_id, regenerate_code, enable_shuffling, generate_images)
                        VALUES($1, $2, $3, $4)
                        ON CONFLICT (book_id) 
                        DO NOTHING;
                        '''
                    await connection.execute(q, book_id, regenerate_code, enable_shuffling, generate_images)
                return self.write_api_response(1)

        elif action == "delete_book_id_from_generation_queue":
            '''
                This action is used to delete the book id from the table.
            '''
            book_id = self.get_body_argument('book_id', None)
            if book_id is not None:
                book_id = int(book_id)
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "DELETE FROM eg_book_queue WHERE book_id = $1;"
                        await connection.execute(q, book_id)
                return self.write_api_response(1)

        elif action == "update_book_status":
            '''
                This action is used to update the book generation status.
            '''
            book_id = int(self.get_body_argument('book_id'))
            book_status = int(self.get_body_argument('book_status'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET status = $1 WHERE ID = $2;"
                    await connection.execute(q, book_status, book_id)
            return self.write_api_response(1)

        elif action == "update_total_pages_in_book":
            '''
                This action is used to update the total pages of book.
            '''
            book_id = int(self.get_body_argument('book_id'))
            total_pages_in_book = int(self.get_body_argument('total_pages_in_book'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET total_pages_in_book = $1 WHERE ID = $2;"
                    await connection.execute(q, total_pages_in_book, book_id)
            return self.write_api_response(1)

        elif action == "update_all_merged_pdf_files":
            '''
                This action is used to update the json of book pdfs path.
            '''
            book_id = int(self.get_body_argument('book_id'))
            all_merged_pdf_files = self.get_body_argument('all_merged_pdf_files')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET all_merged_pdf_files = $1 WHERE ID = $2;"
                    await connection.execute(q, all_merged_pdf_files, book_id)
            return self.write_api_response(1)

        elif action == "update_created_files":
            '''
                This action is used to update the created files list.
            '''
            book_id = int(self.get_body_argument('book_id'))
            created_files = self.get_body_argument('created_files')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET created_files = $1 WHERE ID = $2;"
                    await connection.execute(q, created_files, book_id)
            return self.write_api_response(1)

        elif action == "update_about_the_exam":
            '''
                This action is used to update the json for about the exam.
            '''
            book_id = int(self.get_body_argument('book_id'))
            about_the_exam = self.get_body_argument('about_the_exam')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET about_the_exam = $1 WHERE ID = $2;"
                    await connection.execute(q, about_the_exam, book_id)
            return self.write_api_response(1)

        elif action == "update_info_last_updated":
            '''
                This action is used to update book info last updated date time.
            '''
            book_id = int(self.get_body_argument('book_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET info_last_updated = NOW() at time zone 'utc' WHERE ID = $1;"
                    await connection.execute(q, book_id)
            return self.write_api_response(1)

        elif action == "update_content_last_updated":
            '''
                This action is used to update book content last updated date time.
            '''
            book_id = int(self.get_body_argument('book_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET content_last_updated = NOW() at time zone 'utc' WHERE ID = $1;"
                    await connection.execute(q, book_id)
            return self.write_api_response(1)

        elif action == "save_book_test_data":
            '''
            This action is used to save the Book Data of any particular book_id and test_id
            '''
            tests_data_dict_str = self.get_body_argument('tests_data_dict', None)
            if tests_data_dict_str is not None:
                tests_data_dict = escape.json_decode(tests_data_dict_str)
                book_id = int(tests_data_dict['book_id'])
                tests_data = tests_data_dict['tests_data']
                test_ids, data = [], []
                for test_details in tests_data:
                    test_ids.append(test_details[1])
                    data.append([book_id, *test_details])
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            DELETE FROM eg_book_chapter_quality_check_tracking
                            WHERE chapter_id = ANY(
                                SELECT ID FROM eg_book_data
                                WHERE test_id = ANY($1::INT[]) AND book_id = $2
                            );
                            '''
                        await connection.execute(q, test_ids, book_id)
                        q = "DELETE FROM eg_book_data WHERE book_id = $1;"
                        await connection.execute(q, book_id)
                        q = '''
                            INSERT INTO eg_book_data (book_id, section_name, test_id, chapter_name, generate_status, supported_lang, test_sections, chapter_serial, extra_chapter_details)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                            ON CONFLICT(book_id, test_id) DO UPDATE
                            SET section_name = $2, chapter_name = $4, generate_status = $5;
                            '''
                        await connection.executemany(q, data)
                return self.write_api_response(1)

        elif action == "update_all_img_links":
            '''
                This action is used to update the json of book images path.
            '''
            book_id = int(self.get_body_argument('book_id'))
            all_img_links = self.get_body_argument('all_img_links')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_book_details SET all_img_links = $1 WHERE ID = $2;"
                    await connection.execute(q, all_img_links, book_id)
            return self.write_api_response(1)

        else:
            return self.write_api_response('', False, 'Invalid data!')
