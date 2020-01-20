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
LISTENING_AGENTS_PORTS = ['8001', '8002', '8003']
PYTHON_PATH = 'python'
MAX_PLUGGABLE_IMPORT_PROCESSES = 5

from dotenv import load_dotenv
import tornado.ioloop
from tornado.web import RequestHandler
import aiohttp
from aiohttp.client_exceptions import ClientConnectionError
import logging
from os.path import dirname, join, exists
import os, glob
import subprocess
from handlers.services import manage_test_json_data

dotenv_path = join(dirname(__file__), '.env')
load_dotenv(dotenv_path)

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
        eg_hosttable_prefix = self.get_body_argument('eg_hosttable_prefix')
        async with aiohttp.ClientSession() as session:
            urls = [REFRESH_ROUTE_URL%port for port in LISTENING_AGENTS_PORTS]
            payload = {'key': 'lo&behold', 'origin_hosttable_prefix': eg_hosttable_prefix}
            for upstream_url in urls:
                try:
                    logger.info('Broadasting upstream at: %s' % upstream_url)
                    await session.post(upstream_url, data=payload)
                    logger.info('  | Success')
                except ClientConnectionError as err:
                    logger.error(' | %s', err.strerror)


class PluggableImportProcess(RequestHandler):
    async def post(self):
        ##############################################################
        session_id = self.get_body_argument('session_id')
        eg_hosttable_prefix = self.get_body_argument('eg_hosttable_prefix')
        user_cookie = self.get_body_argument('user_cookie')
        if str(eg_hosttable_prefix) != os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'):
            return self.write("0")
        ##############################################################
        service_file = 'handlers/services/pluggable_import.py'
        existing_processes = next(os.walk(os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH")))[1]
        if len(existing_processes) <= MAX_PLUGGABLE_IMPORT_PROCESSES and session_id in existing_processes:
            cmd = [PYTHON_PATH, service_file, session_id, user_cookie]
            subprocess.Popen(cmd)
        return self.write("1")


class DumpTestJson(RequestHandler):
    async def post(self):
        ##############################################################
        # current_user = self.get_body_argument('current_user')
        # eg_hosttable_prefix = self.get_body_argument('eg_hosttable_prefix')
        test_ids = self.get_body_argument('test_id').split(',')
        test_ids = [int(test_id) for test_id in test_ids]
        media_target_path = self.get_body_argument('media_target_path')
        current_user = self.get_body_argument('current_user')
        ##############################################################
        zip_file_path = manage_test_json_data.dumpTestJsonData(test_ids, media_target_path, current_user)
        self.write(zip_file_path)

class RemoveTestJsonZip(RequestHandler):
    def get(self):
        print(os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'))
        manage_test_json_data.deleteZipFiles(os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'))
        self.write("1")


class Application(tornado.web.Application):
    def __init__(self, port):
        routes = [
            (r"/broadcast_update", BroadcaseUpdateToAppServers),
            (r"/process_queues/pluggable_import", PluggableImportProcess),
            (r"/dump_test_json", DumpTestJson),
            (r"/remove_test_json", RemoveTestJsonZip)
        ]
        tornado.web.Application.__init__(self, handlers=routes)
        logger.info('Listening on port: %s' % port)
        # For the world to exist peacefully, this application should always listen on localhost.
        self.listen(port, address='127.0.0.1')


if __name__ == '__main__':
    application = Application(os.getenv('BROADCAST_AGENT_PORT'))
    tornado.ioloop.IOLoop.current().start()