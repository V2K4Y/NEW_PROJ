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


class ManageBookDetails(BaseHandler):
    @userLevel8
    async def get(self):
        action = self.get_argument('action')
        if action == 'get_book_data':
            '''
            This action is used to get the Book Data of any particular Book ID
            '''
            book_id = self.get_argument('book_id', None)
            if book_id is not None:
                book_id = int(book_id)
                response_ds = []
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT book_id, test_id, chapter_name, test_data, qid_json_map, generate_status FROM eg_book_data WHERE book_id = $1"
                    book_test_data_list = await connection.fetch(q, book_id)
                for test_data_row in book_test_data_list:
                    test_data = { 'book_id': test_data_row['book_id'], 'test_id': test_data_row['test_id'], 'chapter_name': test_data_row['chapter_name'], 'test_data': test_data_row['test_data'], 'qid_json_map': test_data_row['qid_json_map'], 'generate_status': test_data_row['generate_status'] }
                    response_ds.append(test_data)

                return self.write_api_response(response_ds)

        elif action == 'get_book_list':
            '''
            This action is used to get the Book List
            '''
            response_ds = []
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, isbn, book_title, book_subtitle, edition, price::TEXT, exam_cutoff::TEXT, all_img_links, date_created::TEXT, status
                    FROM eg_book_details
                    ORDER BY ID DESC
                    '''
                book_list = await connection.fetch(q)

            for book_row in book_list:
                book_details = { 'book_id': book_row['id'], 'isbn': book_row['isbn'], 'book_title': book_row['book_title'], 'book_subtitle': book_row['book_subtitle'], 'edition': book_row['edition'], 'price': book_row['price'], 'exam_cutoff': book_row['exam_cutoff'], 'all_img_links': escape.json_decode(book_row['all_img_links']), 'date_created': book_row['date_created'], 'status': book_row['status'] }
                response_ds.append(book_details)
            return self.write_api_response(response_ds)

        elif action == 'get_book_details':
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

            response_ds = list(map(lambda row: [row['user_name'], row['activity_type'], row['date_created']], download_history))
            return self.write_api_response(response_ds)

        else:
            return self.write_api_response("Access denied!")

    @userLevel8
    async def post(self):
        action = self.get_argument('action', None)
        if action is not None:
            if action == "save_book_test_data":
                '''
                This action is used to save the Book Data of any particular book_id and test_id
                '''
                book_id = self.get_body_argument('book_id', None)
                test_id = self.get_body_argument('test_id', None)
                chapter_name = self.get_body_argument('chapter_name')
                test_data = self.get_body_argument('test_data')
                qid_json_map = self.get_body_argument('qid_json_map')
                generate_status = int(self.get_body_argument('generate_status', 0))
                if book_id is not None:
                    book_id = int(book_id)
                    test_id = int(test_id)
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            sql = "SELECT COUNT(*) AS avail FROM eg_book_data WHERE book_id = $1 AND test_id = $2"
                            is_test_data_available = await connection.fetch(sql, book_id, test_id)
                            if is_test_data_available[0]['avail'] > 0:
                                sql = "UPDATE eg_book_data SET chapter_name = $1, test_data = $2, qid_json_map = $3, generate_status = $4 WHERE book_id = $5 AND test_id = $6"
                                await connection.execute(sql, chapter_name, test_data, qid_json_map, generate_status, book_id, test_id)
                            else:
                                sql = "INSERT INTO eg_book_data (book_id, test_id, chapter_name, test_data, qid_json_map, generate_status) VALUES ($1, $2, $3, $4, $5, $6);"
                                await connection.execute(sql, book_id, test_id, chapter_name, test_data, qid_json_map, generate_status)
                    return self.write_api_response(1)

            elif action == "save_book_details":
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
                        sql = "UPDATE eg_book_details SET test_url = $1, isbn = $2, edition = $3, price = $4, book_title = $5, book_subtitle = $6, cover_page_data = $7, about_the_exam = $8, l1_name = $9, exam_cutoff = $10, all_img_links = $11, book_data_list = $12, table_of_content_list = $13, created_files = $14, status = $15, created_by = $16 WHERE id = $17"
                        await connection.execute(sql, test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by, book_id)
                    else:
                        sql = "INSERT INTO eg_book_details (test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING ID"
                        book_id = await connection.fetchval(sql, test_url, isbn, edition, price, book_title, book_subtitle, cover_page_data, about_the_exam, l1_name, exam_cutoff, all_img_links, book_data_list, table_of_content_list, created_files, status, created_by)
                return self.write_api_response(book_id)

            elif action == "save_book_project_activities_tracking":
                '''
                Create a record of user who has downloaded the book.
                '''
                book_id = int(self.get_body_argument('book_id'))
                activity_type = int(self.get_body_argument('activity_type'))
                async with self.settings['pool'].acquire() as connection:
                    sql = "INSERT INTO eg_tracking_testseries_book_project_activities (book_id, user_id, activity_type) VALUES ($1, $2, $3)"
                    await connection.execute(sql, book_id, self.current_user, activity_type)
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
                    This action is used to insert the book id with regenerate code and queue status.
                    There are two types of regenerate code are available,
                        0 : It means which book id is inserted with this code only newly added chapters are generated. 
                        1 : It means which book id is inserted with this code all chapters are generated. 
                    And also there are two types of queue status are available,
                        0 : It means which book id is inserted with this status that book is waiting for generation. 
                        1 : It means which book id is inserted with this status that book is in progress (generating). 
                '''
                book_id = self.get_body_argument('book_id', None)
                regenerate_code = int(self.get_body_argument('regenerate_code', 0))
                queue_status = int(self.get_body_argument('queue_status', 0))
                operation = self.get_body_argument('operation', 'add')
                if book_id is not None:
                    book_id = int(book_id)
                    async with self.settings['pool'].acquire() as connection:
                        if operation == "add":
                            # If Book ID already exists then we will not add Book ID. 
                            sql = '''
                                    INSERT INTO eg_book_queue (book_id, regenerate_code, queue_status)
                                    VALUES($1, $2, $3) 
                                    ON CONFLICT (book_id) 
                                    DO NOTHING
                                  '''
                            await connection.execute(sql, book_id, regenerate_code, queue_status)
                        elif operation == "update":
                            sql = "UPDATE eg_book_queue SET queue_status = $1 WHERE book_id = $2"
                            await connection.execute(sql, queue_status, book_id)
                    return self.write_api_response(1)

            elif action == "delete_book_id_from_generation_queue":
                '''
                    This action is used to delete the book id from the table.
                '''
                book_id = self.get_body_argument('book_id', None)
                if book_id is not None:
                    book_id = int(book_id)
                    async with self.settings['pool'].acquire() as connection:
                        sql = "DELETE FROM eg_book_queue WHERE book_id = $1"
                        await connection.execute(sql, book_id)
                    return self.write_api_response(1)

            elif action == "get_generation_queue":
                '''
                    This action is used to get the queue of those book ids which are waiting or in-progress.
                '''
                async with self.settings['pool'].acquire() as connection:
                    sql = "SELECT book_id, regenerate_code::INTEGER, queue_status::INTEGER FROM eg_book_queue ORDER BY ID ASC"
                    queue_data = await connection.fetch(sql)

                response_ds = list(map(lambda row: [row['book_id'], row['regenerate_code'], row['queue_status']], queue_data))
                return self.write_api_response(response_ds)

            elif action == "add_option":
                '''
                    This action is used to add an option into the table.
                '''
                option_key = self.get_body_argument('option_key', None)
                option_value = self.get_body_argument('option_value')
                if option_key is not None:
                    async with self.settings['pool'].acquire() as connection:
                        sql = "INSERT INTO eg_book_projects_options (option_key, option_value) VALUES ($1, $2)"
                        await connection.execute(sql, option_key, option_value)
                    return self.write_api_response(1)

            elif action == "delete_option":
                '''
                    This action is used to delete the option from the table.
                '''
                option_key = self.get_body_argument('option_key', None)
                if option_key is not None:
                    async with self.settings['pool'].acquire() as connection:
                        sql = "DELETE FROM eg_book_projects_options WHERE option_key = $1"
                        await connection.execute(sql, option_key)
                    return self.write_api_response(1)

            elif action == "get_option":
                '''
                    This action is used to get the value of any option_key.
                '''
                option_key = self.get_body_argument('option_key', None)
                if option_key is not None:
                    async with self.settings['pool'].acquire() as connection:
                        sql = "SELECT option_value FROM eg_book_projects_options WHERE option_key = $1"
                        option_value = await connection.fetchval(sql, option_key)
                    return self.write_api_response(option_value)

            return self.write_api_response('', False, 'Invalid data!')
