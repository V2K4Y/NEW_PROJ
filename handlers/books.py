from os import getenv
from tornado.web import escape

from . import services
from .base import (BaseHandler, userLevel8)


class CreateBookTestDataZip(BaseHandler):
    @userLevel8
    async def get(self):
        action = self.get_argument('action')
        if action == 'get_test_json_data':
            '''
            This action is used to get the JSON Data of any test id in zip format.
            '''
            test_ids = escape.json_decode(self.get_argument('test_id'))
            async with self.settings['pool'].acquire() as connection:
                zip_file_path = await services.create_book_test_data_zip.dumpTestJsonData(connection, test_ids, getenv('TEMP_DUMP_FOLDER'), self.current_user)

            return self.write_api_response(zip_file_path)
        else:
            return self.write_api_response("Access denied!")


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
                            SET status=$1, passed_qc_review_fail_user_id=$2, passed_qc_review_fail_date=NOW() at time zone 'utc'
                            WHERE ID=$3;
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
        if action == 'get_book_details':
            '''
            This action is used to get the Book details of any book
            This Api get Book details by using book_id OR by using book_title, book_subtitle, edition
            '''
            book_id = self.get_argument('book_id', None)
            book_title = self.get_argument('book_title', None)
            book_subtitle = self.get_argument('book_subtitle', None)
            edition = self.get_argument('edition', None)

            response_status = True
            response_ds = dict()

            q = "SELECT ID, test_url, isbn, edition, price::TEXT, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff::TEXT, all_img_links, book_data_list, table_of_content_list, created_files, date_created::TEXT, status, created_by FROM eg_book_details "

            async with self.settings['pool'].acquire() as connection:
                if book_id is not None:
                    book_id = int(book_id)
                    q = "%s WHERE ID = $1" %(q)
                    res = await connection.fetchrow(q, book_id)
                elif book_title is not None and book_subtitle is not None and edition is not None:
                    q = "%s WHERE book_title = $1 AND book_subtitle = $2 AND edition = $3" %(q)
                    res = await connection.fetchrow(q, book_title, book_subtitle, edition)
                else:
                    response_status = False

            if response_status is True and res is not None:
                response_ds = {
                    'book_id': res['id'],
                    'test_url': res['test_url'],
                    'isbn': res['isbn'],
                    'edition': res['edition'],
                    'price': res['price'],
                    'book_title': res['book_title'],
                    'book_subtitle': res['book_subtitle'],
                    'l1_name': res['l1_name'],
                    'exam_cutoff': res['exam_cutoff'],
                    'book_data_list': res['book_data_list'],
                    'table_of_content_list': res['table_of_content_list'],
                    'created_files': res['created_files'],
                    'date_created': res['date_created'],
                    'status': res['status'],
                    'created_by': res['created_by'],
                    'cover_page_data': '',
                    'about_the_exam': '',
                    'all_img_links': ''
                }
                if res['cover_page_data'] != "":
                    response_ds['cover_page_data'] = escape.json_decode(res['cover_page_data'])
                if res['about_the_exam'] != "":
                    response_ds['about_the_exam'] = escape.json_decode(res['about_the_exam'])
                if res['all_img_links'] != "":
                    response_ds['all_img_links'] = escape.json_decode(res['all_img_links'])

            return self.write_api_response(response_ds, response_status)

        elif action == "get_book_activities_history":
            '''
            This action is used to get the list of those users who have downloaded the book.
            '''
            book_id = int(self.get_argument('book_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.user_name, TBD.date_created::TEXT, TBD.activity_type::INTEGER
                    FROM eg_tracking_testseries_book_project_activities AS TBD
                    INNER JOIN eg_1_users AS EU ON EU.ID = TBD.user_id
                    WHERE TBD.book_id=$1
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
                book_id = self.get_body_argument('book_id', None)
                test_url =  self.get_body_argument('test_url')
                isbn =  self.get_body_argument('isbn')
                edition =  self.get_body_argument('edition')
                price =  float(self.get_body_argument('price', 0))
                book_title =  self.get_body_argument('book_title')
                book_subtitle =  self.get_body_argument('book_subtitle')
                cover_page_data =  self.get_body_argument('cover_page_data')
                about_the_exam =  self.get_body_argument('about_the_exam')
                l1_name =  self.get_body_argument('l1_name')
                exam_cutoff =  float(self.get_body_argument('exam_cutoff', 0))
                all_img_links =  self.get_body_argument('all_img_links')
                book_data_list =  self.get_body_argument('book_data_list')
                table_of_content_list =  self.get_body_argument('table_of_content_list')
                created_files =  self.get_body_argument('created_files')
                status =  int(self.get_body_argument('status', 0))
                created_by =  self.get_body_argument('created_by')
                async with self.settings['pool'].acquire() as connection:
                    if book_id is not None:
                        book_id = int(book_id)
                        q = "UPDATE eg_book_details SET test_url = $1, isbn = $2, edition = $3, price = $4, book_title = $5, book_subtitle = $6, cover_page_data = $7, about_the_exam = $8, l1_name = $9, exam_cutoff = $10, all_img_links = $11, book_data_list = $12, table_of_content_list = $13, created_files = $14, status = $15, created_by = $16 WHERE id = $17"
                        await connection.execute(q, test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by, book_id)
                    else:
                        q = "INSERT INTO eg_book_details (test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING ID"
                        book_id = await connection.fetchval(q, test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by)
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
    async def post(self):
        BOOK_PROJECT_KEY = getenv('BOOK_PROJECT_KEY')
        API_KEY = self.get_argument('API_KEY', None)

        if API_KEY != BOOK_PROJECT_KEY:
            return self.write_api_response('', False, 'UnAuthorized')

        action = self.get_argument('action', None)
        if action is not None:
            if action == "save_book_id_in_generation_queue":
                '''
                    This action is used to insert the book id with regenerate code.
                    There are two types of regenerate code are available,
                        0 : It means which book id is inserted with this code only newly added chapters are generated.
                        1 : It means which book id is inserted with this code all chapters are generated. 
                '''
                book_id = self.get_body_argument('book_id', None)
                regenerate_code = int(self.get_body_argument('regenerate_code', 0))
                operation = self.get_body_argument('operation', 'add')
                if book_id is not None:
                    book_id = int(book_id)
                    async with self.settings['pool'].acquire() as connection:
                        # If Book ID already exists then we will not add Book ID. 
                        q = '''
                            INSERT INTO eg_book_queue (book_id, regenerate_code)
                            VALUES($1, $2) 
                            ON CONFLICT (book_id) 
                            DO NOTHING
                            '''
                        await connection.execute(q, book_id, regenerate_code)
                    return self.write_api_response(1)

            elif action == "delete_book_id_from_generation_queue":
                '''
                    This action is used to delete the book id from the table.
                '''
                book_id = self.get_body_argument('book_id', None)
                if book_id is not None:
                    book_id = int(book_id)
                    async with self.settings['pool'].acquire() as connection:
                        q = "DELETE FROM eg_book_queue WHERE book_id = $1"
                        await connection.execute(q, book_id)
                    return self.write_api_response(1)

            elif action == "get_generation_queue":
                '''
                    This action is used to get the queue of those book ids which are waiting or in-progress.
                '''
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT book_id, regenerate_code::INTEGER FROM eg_book_queue ORDER BY ID ASC"
                    queue_data = await connection.fetch(q)

                response_ds = [[row['book_id'], row['regenerate_code']] for row in queue_data]
                return self.write_api_response(response_ds)

            elif action == 'get_book_list':
                '''
                This action is used to get the Book List
                '''
                book_status = self.get_argument('book_status', None)
                response_ds = []
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT ID, isbn, book_title, book_subtitle, edition, price::TEXT, exam_cutoff::TEXT, all_img_links, date_created::TEXT, status FROM eg_book_details "
                    if book_status is not None:
                        book_status = int(book_status)
                        q = "%s WHERE status = $1 ORDER BY ID DESC" %(q)
                        book_list = await connection.fetch(q, book_status)
                    else:
                        q = "%s ORDER BY ID DESC" %(q)
                        book_list = await connection.fetch(q)

                for book_row in book_list:
                    book_details = { 'book_id': book_row['id'], 'isbn': book_row['isbn'], 'book_title': book_row['book_title'], 'book_subtitle': book_row['book_subtitle'], 'edition': book_row['edition'], 'price': book_row['price'], 'exam_cutoff': book_row['exam_cutoff'], 'all_img_links': escape.json_decode(book_row['all_img_links']), 'date_created': book_row['date_created'], 'status': book_row['status'] }
                    response_ds.append(book_details)
                return self.write_api_response(response_ds)

            elif action == "update_book_status":
                '''
                    This action is used to update the book generation status.
                '''
                book_id = int(self.get_body_argument('book_id'))
                book_status = int(self.get_body_argument('book_status'))
                async with self.settings['pool'].acquire() as connection:
                    q = "UPDATE eg_book_details SET status = $1 WHERE ID = $2"
                    await connection.execute(q, book_status, book_id)
                return self.write_api_response(1)

            elif action == 'get_book_data':
                '''
                This action is used to get the Book Data of any particular Book ID
                '''
                book_id = self.get_argument('book_id', None)
                if book_id is not None:
                    book_id = int(book_id)
                    response_ds = []
                    async with self.settings['pool'].acquire() as connection:
                        q = "SELECT ID AS chapter_id, book_id, test_id, chapter_name, test_data, generate_status FROM eg_book_data WHERE book_id = $1"
                        book_test_data_list = await connection.fetch(q, book_id)
                    for test_data_row in book_test_data_list:
                        test_data = { 'chapter_id': test_data_row['chapter_id'], 'book_id': test_data_row['book_id'], 'test_id': test_data_row['test_id'], 'chapter_name': test_data_row['chapter_name'], 'test_data': test_data_row['test_data'], 'generate_status': test_data_row['generate_status'] }
                        response_ds.append(test_data)

                    return self.write_api_response(response_ds)

            elif action == "save_book_test_data":
                '''
                This action is used to save the Book Data of any particular book_id and test_id
                '''
                tests_data_dict_str = self.get_body_argument('tests_data_dict', None)
                if tests_data_dict_str is not None:
                    tests_data_dict = escape.json_decode(tests_data_dict_str)
                    book_id = int(tests_data_dict['book_id'])
                    tests_data = tests_data_dict['tests_data']
                    test_ids = list()
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            for test_id in tests_data:
                                chapter_name = tests_data[test_id]['chapter_name']
                                test_data = tests_data[test_id]['test_data']
                                generate_status = tests_data[test_id]['generate_status']
                                test_id = int(test_id)
                                q = '''
                                    INSERT INTO eg_book_data (book_id, test_id, chapter_name, test_data, generate_status) 
                                    VALUES ($1, $2, $3, $4, $5)
                                    ON CONFLICT(book_id, test_id) DO UPDATE
                                    SET chapter_name=$3, test_data=$4, generate_status=$5;
                                    '''
                                await connection.execute(q, book_id, test_id, chapter_name, test_data, generate_status)
                                test_ids.append(test_id)
                            q = "DELETE FROM eg_book_data WHERE book_id = $1 AND NOT test_id = ANY($2)"
                            await connection.execute(q, book_id, test_ids)
                    return self.write_api_response(1)

            return self.write_api_response('', False, 'Invalid data!')
