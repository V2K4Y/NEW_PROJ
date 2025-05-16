'''
Architecture for broadcasting changes from 1 app server to all app servers
    - As whitelabel metadata is cached in memory by all application servers separately,
      edit in any one of them makes all other go out of sync.
      Thus the behavious can go erratic among different instances
    - The broadcaster architecture introduces new external agent here & its corresponding handlers inside app servers.
      Agent broadcasts to all application instances.
      Handler listens to the broadcast agent's invocations and update their memory for the particular whitelabel client.
'''

REFRESH_ROUTE_URL = 'http://localhost:%s/wl_admin/memrefresh/wlclient'
LISTENING_AGENTS_PORTS = ['8001']
PYTHON_PATH = 'python'
MAX_PLUGGABLE_IMPORT_PROCESSES = 100 # If this value will be upadated then 'que_length' check will also be upadted in wl_admin.py file

import subprocess
import logging, os, asyncio
from datetime import datetime, timedelta
from handlers.common import evaluateSubmittedTest
import traceback
import asyncpg
import aiohttp
from dotenv import load_dotenv
import tornado.ioloop
from tornado.web import RequestHandler, escape
from dateutil import tz

dotenv_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


logging.basicConfig(format='[%(asctime)s] p%(thread)s {%(filename)s:%(lineno)d} %(levelname)s - %(message)s',
                    datefmt='%H:%M:%S',
                    level=logging.DEBUG
                    )
logger = logging.getLogger()


class BroadcaseUpdateToAppServers(RequestHandler):
    '''
    Requests all app servers registered here to refresh their memory data for a WL Client
    '''
    async def post(self):
        # Retrieve body arguments
        action = self.get_body_argument('action')
        eg_hosttable_prefix = int(self.get_body_argument('eg_hosttable_prefix'))
        delete_old_domain = self.get_body_argument('delete_old_domain', None)
        # Update all app servers
        async with aiohttp.ClientSession() as session:
            urls = [REFRESH_ROUTE_URL%port for port in LISTENING_AGENTS_PORTS]
            # TODO: Remove hard-coding security key and retrieve it dynamically from table "eg_general_configurations_data" like it has been done for other documented keys in that table
            payload = {
                'key': 'lo&behold',
                'action': action,
                'eg_hosttable_prefix': eg_hosttable_prefix
            }
            if delete_old_domain is not None:
                payload['delete_old_domain'] = delete_old_domain
            for upstream_url in urls:
                try:
                    logger.info('Broadasting upstream at: %s' % upstream_url)
                    await session.post(upstream_url, data=payload)
                    logger.info('  | Success')
                except aiohttp.client_exceptions.ClientConnectionError as err:
                    logger.error(' | %s', err.strerror)


class PluggableImportProcess(RequestHandler):
    async def post(self):
        ##############################################################
        session_id = self.get_body_argument('session_id')
        eg_hosttable_prefix = self.get_body_argument('eg_hosttable_prefix')
        user_cookie = self.get_body_argument('user_cookie')
        ##############################################################
        service_file = 'handlers/services/pluggable_import.py'
        existing_processes = next(os.walk(os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH")))[1]
        if len(existing_processes) <= MAX_PLUGGABLE_IMPORT_PROCESSES and session_id in existing_processes:
            cmd = [PYTHON_PATH, service_file, session_id, user_cookie]
            subprocess.Popen(cmd)
        return self.write("1")


class ImportDocxProcess(RequestHandler):
    async def post(self):
        ##############################################################
        import_id    = self.get_body_argument('import_id')
        user_cookie  = self.get_body_argument('user_cookie')
        testDataJson = self.get_body_argument('testDataJson')
        PYTHON_PATH  = 'python'
        #############################################################
        service_file = 'handlers/services/import_docx.py'
        cmd = [PYTHON_PATH, service_file, import_id, user_cookie , testDataJson]
        subprocess.Popen(cmd)


class TestEvaluationWorkerHandler(RequestHandler):
    async def post(self):
        
        async def workerExecutor(self):
            '''
            This worker executor is triggered by the TestEvaluationWorkerHandler. It follows these steps:
                1. Check Active Processes: It begins by checking the number of active evaluation processes in the queue.
                2. Start Evaluation (If Under Limit): If there are less than 5 active processes, it initiates a new evaluation worker.
                3. Fetch Submission: The evaluation worker checks the queue for pending test submissions.
                4. Evaluate Submission:
                        If the queue is not empty, it retrieves the first test submission and begins evaluation.
                        If the evaluation succeeds, the submission is removed from the queue.
                        If the evaluation fails, the submission is updated with the error message and is_evaluating is set to False.
                5. Exit: If the queue is empty, the worker exits.
            '''
            pool = self.settings['db_pool']
            
            async def evaluationWorker(self):
                async with pool.acquire() as connection:
                    while True:
                        async with connection.transaction():
                            '''
                            Below query is used to fetch the first test submission from the queue.
                            The 'FOR UPDATE SKIP LOCKED' clause ensures that the row is locked for during the transaction,
                            preventing other transactions from accessing it until the current transaction is complete.
                            '''
                            q = '''
                                UPDATE eg_test_evaluation_queue AS TEQ
                                SET is_evaluating = TRUE
                                FROM (
                                    SELECT ID
                                    FROM eg_test_evaluation_queue
                                    WHERE is_evaluating IS NULL
                                    FOR UPDATE SKIP LOCKED
                                    LIMIT 1
                                ) AS sub
                                WHERE TEQ.ID = sub.ID
                                RETURNING TEQ.ID, TEQ.test_id, TEQ.user_id, TEQ.client_id, TEQ.test_json, TEQ.date_created;
                                ''' 
                            test_data = await connection.fetchrow(q)
                            if test_data is None:
                                break
                        try:
                            evaluation_result = await evaluateSubmittedTest(connection, test_data['test_id'], test_data['user_id'], test_data['client_id'], escape.json_decode(test_data['test_json']), test_data['date_created'])
                            if evaluation_result['status']:
                                async with connection.transaction():
                                    q = "DELETE FROM eg_test_evaluation_queue WHERE ID = $1;"
                                    await connection.execute(q, test_data['id'])
                            else:
                                async with connection.transaction():
                                    q = '''
                                        UPDATE eg_test_evaluation_queue 
                                        SET is_evaluating = False, remarks = $1 
                                        WHERE ID = $2;
                                        '''
                                    await connection.execute(q, evaluation_result['message'], test_data['id'])
                        except Exception as e:
                            async with connection.transaction():
                                q = '''
                                    UPDATE eg_test_evaluation_queue 
                                    SET is_evaluating = False, remarks = $1 
                                    WHERE ID = $2;
                                    '''
                                await connection.execute(q, traceback.format_exc(), test_data['id'])                            
                        
            # getting the number of active processes
            async with pool.acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_test_evaluation_queue WHERE is_evaluating = TRUE;"
                active_processes_count =  await connection.fetchval(q)
        
            # If the number of processes is less than or equal to 5, run the evaluation worker
            if active_processes_count < 5:
                await evaluationWorker(self)


        loop = asyncio.get_event_loop()
        loop.create_task(workerExecutor(self))
        self.write("1")


async def init():
    '''
    Initialize the database connection pool.
    '''
    db_pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    return db_pool

class Application(tornado.web.Application):
    def __init__(self, port, db_pool):
        routes = [
            (r"/broadcast_update", BroadcaseUpdateToAppServers),
            (r"/process_queues/pluggable_import", PluggableImportProcess),
            (r"/import_docx_process", ImportDocxProcess),
            (r"/evaluate_test", TestEvaluationWorkerHandler)
        ]
        settings = {
            "db_pool": db_pool
        }
        tornado.web.Application.__init__(self, handlers=routes, **settings)
        logger.info('Listening on port: %s' % port)
        # For the world to exist peacefully, this application should always listen on localhost.
        self.listen(port, address='127.0.0.1')


async def cronService():
    '''
    Primary Requirement of this cron service was to run the scheduled scripts on specific times.
    This cronService was written for scheduling of firebase_notifications,
    which can be extended for other general purpose use cases in the future.
    '''
    firebase_script_location = 'util/firebase_notification'

    async def execute_script(script_to_execute, script_id):
        '''
        script_to_execute : this is a string variable is the path that points to script which needs to be executed.
        script_id : this contains the id whose last_executed time needs to updated after executing the script.
        '''
        if os.path.exists(script_to_execute): # checking whether script exists in firebase_notification_script_folder
            logger.info("Executing script %s" % script_to_execute)

            # API call to Update the exec time in database
            UPDATE_DATA_API_URL = "%s/api/v1/cronservices?action=update_exec_time&api_key=%s" % (os.getenv('HOME_URL'), os.getenv('UPSTREAM_KEY'))
            data = {
                "cron_id" : script_id
            }
            async with aiohttp.ClientSession() as session:
                res = await session.post(UPDATE_DATA_API_URL, json=data)

            result = await res.json()
            cron_log_id = result['result']['data']['cron_log_id'] # cron log id is used for updating the cron_log status
            cmd = [PYTHON_PATH, script_to_execute, "-cid", str(cron_log_id)]
            subprocess.Popen(cmd)
        else:
            logger.info("%s script not found" % script_to_execute)

    GET_DATA_API_URL = "%s/api/v1/cronservices?action=getlist&api_key=%s" % (os.getenv('HOME_URL'), os.getenv('UPSTREAM_KEY'))
    async with aiohttp.ClientSession() as session:
        res = await session.get(GET_DATA_API_URL)
        if res:
            res_data = await res.json()
        else:
            logger.info('No data found for cronservice')
            return
    for services in res_data['result']['data']: # Looping through all crons to find the correct script to execute

        if services['last_executed'] is None : # Checking if the cron_service script is executing for the first time or not
            now_timestamp = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
            first_run_time = datetime.strptime(services['first_run_time'], '%Y-%m-%d %H:%M:%S.%f%z')

            if now_timestamp >= first_run_time:
                script_to_execute = "%s/%s.py" % (firebase_script_location, services['script'])
                await execute_script(script_to_execute, services['ID'])

        else: # Script has already executed once now checking whether we need to execute it again
            now_timestamp = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
            last_executed_time = datetime.strptime(services['last_executed'], '%Y-%m-%d %H:%M:%S.%f%z')
            new_executed_time = last_executed_time + timedelta(seconds=services['time_interval'])

            if now_timestamp >= new_executed_time: # checking and executing whether the time to execute script has come
                script_to_execute = "%s/%s.py" % (firebase_script_location, services['script'])
                await execute_script(script_to_execute, services['ID'])

    # Sleeping for a minute then calling the cronService again
    await asyncio.sleep(60)
    tornado.ioloop.IOLoop.current().add_callback(cronService)


if __name__ == '__main__':
    config = tornado.ioloop.IOLoop.current().run_sync(init)
    application = Application(os.getenv('BROADCAST_AGENT_PORT'), config)
    tornado.ioloop.IOLoop.current().add_callback(cronService)
    tornado.ioloop.IOLoop.current().start()