'''
These handlers receive update from the broadcast agent as defined in ./../upstream_broadcaster.py.
Because the requests have to be routed into the locally listening clients, the hostname authentication check cannot be done
as defined in the prepare of BaseHandler in ./base.py.

Hence the Handlers defined here extend tornado's RequestHandlers directly.
They are meant to be exclusively used for Broadcast.
Later when broadcaster functionality grows, its unique class should be defined in ./base.py which would then get extended here.
'''

from tornado.web import RequestHandler, HTTPError
from settings import initializeWhiteLabelClientConfig

class WLClientRefresh(RequestHandler):
    async def post(self):
        self.settings['log'].info('>> Received broadcast')
        key = self.get_body_argument('key')
        origin_hosttable_prefix = self.get_body_argument('origin_hosttable_prefix')
        if key == 'lo&behold' and origin_hosttable_prefix.isdigit():
            await initializeWhiteLabelClientConfig(self.settings, int(origin_hosttable_prefix))
        else:
            raise HTTPError(403, "Not Authenticated")