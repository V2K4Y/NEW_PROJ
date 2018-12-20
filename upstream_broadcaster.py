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

from dotenv import load_dotenv
import tornado.ioloop
from tornado.web import RequestHandler
import aiohttp
from aiohttp.client_exceptions import ClientConnectionError
import logging
from os.path import dirname, join, exists
import os

dotenv_path = join(dirname(__file__), '.env')
load_dotenv(dotenv_path)

logging.basicConfig(format='[%(asctime)s] p%(thread)s {%(filename)s:%(lineno)d} %(levelname)s - %(message)s',
                    datefmt='%H:%M:%S',
                    level=logging.DEBUG
                    )
logger = logging.getLogger()

class Update(RequestHandler):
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

class Application(tornado.web.Application):
    def __init__(self, port):
        routes = [
            (r"/", Update)
        ]
        tornado.web.Application.__init__(self, handlers=routes)
        logger.info('Listening on port: %s' % port)
        # For the world to exist peacefully, this application should always listen on localhost.
        self.listen(port, address='127.0.0.1')

if __name__ == '__main__':
    application = Application(os.getenv('BROADCAST_AGENT_PORT'))
    tornado.ioloop.IOLoop.current().start()