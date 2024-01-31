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
        security_key = self.get_body_argument('key')
        action = self.get_body_argument("action")
        eg_hosttable_prefix = self.get_body_argument('eg_hosttable_prefix')
        delete_old_domain = self.get_body_argument('delete_old_domain', None)

        # Basic check
        # TODO: Remove hard-coding security key and retrieve it dynamically from table "eg_general_configurations_data" like it has been done for other documented keys in that table
        if security_key != 'lo&behold' or not eg_hosttable_prefix.isdigit():
            raise HTTPError(403, "Not Authenticated")

        # Type conversion for consistency
        eg_hosttable_prefix = int(eg_hosttable_prefix)

        # Action based handling
        if action == "update_origin_wl_id" or action == 'disable_client_portal':
            await initializeWhiteLabelClientConfig(self.settings, eg_hosttable_prefix, delete_old_domain)
            return self.write("1")
        else:
            raise HTTPError(403, "Ivalid Action")
