from authlib.client.client import OAuthClient
from authlib.client.errors import MismatchingStateError

from tornado.web import escape

from .sso_utils import (autoLoginSignupSSO, validateSSOLoginEndpointResponse, verifiedSSORespToOIDCFmt)
from .base import BaseHandler

from uuid import uuid4
import random

state_cookie_expire_time = 0.000694             # 1 min
_state_tpl = '_authlib_state_{}'


class OPENID_PROVIDER:
    ACCESS_TOKEN_ENDPOINT = "https://oauth.edugorilla.com/oauth/token"
    AUTHORIZATION_ENDPOINT = "https://oauth.edugorilla.com/oauth/authorize"
    USER_INFO_ENDPOINT = "https://oauth.edugorilla.com/api/userinfo"



#################################### EXCLUSIVELY FOR OPENID CLIENT #########################################


async def getOAuthClient(pool, eg_hosttable_prefix):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_oauth2_clients WHERE origin_wl_id=$1;"
            result = await connection.fetchrow(q, eg_hosttable_prefix)

    authlib_data_kwargs = {
        'client_id': result['client_id'],
        'client_secret': result['client_secret'],
        'access_token_url': OPENID_PROVIDER.ACCESS_TOKEN_ENDPOINT,
        'authorize_url': OPENID_PROVIDER.AUTHORIZATION_ENDPOINT,
        'client_kwargs': {
            'scope': ' '.join(escape.json_decode(result['scope']))
        }
    }
    return OAuthClient(**authlib_data_kwargs)


def getAuthCallbackURL(fqdn, request):
    def updateFQDNwithCorrectHTTP():
        """
        When fqdn is 'https' some customer can use it on 'http' if an explicit redirect is not set by the DNS of the client.
        And we cannot do the redirect job ourrselves, because we have the same server for both http / https clients.
        Hence we take 2 steps to prevent any conflict:
            1. With OIDC Client we figure out the right 'HTTP' protocol and fix the FQDN to extract correct redirect URI
            2. WIth OIDC Provider we register both the redirect URI's (http/https), so that it works with client on both cases

        Also if correct protocol wasn't figured out using headers, return original FQDN
        """
        # Normally 'X-Forwarded-Proto' is added if the request was proxied to the application server
        x_forwarded_proto = request.headers.get('X-Forwarded-Proto')
        if x_forwarded_proto == 'https':
            return fqdn.replace('http://', 'https://')
        elif x_forwarded_proto == 'http':
            return fqdn.replace('https://', 'http://')
        else:
            return fqdn
    callback_url = "%s/sso_client/auth_callback" % updateFQDNwithCorrectHTTP()
    return callback_url


class SSO_Login_Initiate(BaseHandler):
    async def get(self):
        auth_client = await getOAuthClient(self.settings['pool'], self.eg_hosttable_prefix)
        callback_url = getAuthCallbackURL(self.eg_hosttable_meta['fqdn'], self.request)
        uri, state = auth_client.generate_authorize_redirect(callback_url)
        ####################################
        # Generic adding `eg_hosttable_prefix` so that Provider knows the domain the request belongs to
        uri = "%s&eg_hosttable_prefix=%s" % (uri, self.eg_hosttable_prefix)
        ####################################
        if state:
            state_key = _state_tpl.format(self.eg_hosttable_prefix)
            self.set_secure_cookie(state_key, state, domain=self.eg_hosttable_meta['cookie_domain'], expires_days=state_cookie_expire_time)
        return self.redirect(uri)


class SSO_Auth_Callback(BaseHandler):
    async def get(self):
        params = {'code': self.get_argument('code')}
        request_state = self.get_argument('state', None)
        if request_state:
            state_key = _state_tpl.format(self.eg_hosttable_prefix)
            state = self.get_secure_cookie(state_key, max_age_days=state_cookie_expire_time).decode()
            if request_state != state:
                raise MismatchingStateError()
            else:
                params['state'] = request_state
                self.clear_cookie(state_key, domain=self.eg_hosttable_meta['cookie_domain'])

        auth_client = await getOAuthClient(self.settings['pool'], self.eg_hosttable_prefix)
        # Request 1 (Exchange code for token)
        callback_url = getAuthCallbackURL(self.eg_hosttable_meta['fqdn'], self.request)
        token = auth_client.fetch_access_token(callback_url, **params)
        #############################
        # TODO: Validate the token
        # Refer doc: https://auth0.com/docs/tokens/guides/id-token/validate-id-token
        #############################
        # Request 2 (Get User Info using the token)
        # Its data response is as documented in OIDC Provider setup.
        resp = auth_client.get(OPENID_PROVIDER.USER_INFO_ENDPOINT, token=token)
        json_data = resp.json()
        # AUTO-LOGIN / AUTO-SIGNUP
        await autoLoginSignupSSO(self, json_data)
        # TRIGGER FUNCTION IN POPUP-PARENT WINDOW OF BROWSER
        html = "<script>window.opener.SSOWindowSuccess();</script>"
        return self.write(html)


#################################### OTHER SOO RELATED CLASSES #########################################


class SSO_User_Details_From_Cookie(BaseHandler):
    """
    When the "client_main_portal" server finds the cookie of "test-series" server, it can query the test-series server using that cookie, to get the user details.
    Using this details, it can auto-login the user.
    Based on the current flow, the other server shouldn't allow auto-signup, because their signup might need fields which test-series might not have.
    """
    async def post(self):
        resp = {'status': False, 'msg': '', 'user_info': None}
        if self.current_user:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT user_email FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                    user_email = await connection.fetchval(q, self.current_user)
            if user_email:
                resp['status'] = True
                resp['msg'] = "Cookie is valid"
                # Only send email. This will be checked on other server to auto-login user
                # Logging in from non-verified parameters can be a security concern for the other server
                resp['user_info'] = {'email': user_email}
            else:
                resp['msg'] = "No email exists for the user"
        else:
            resp['msg'] = "Invalid cookie"
        return self.write(resp)


class SSO_ActivatePackage(BaseHandler):
    async def post(self):
        '''
        Create new account for the user if not already exists and activate coupon based on the package id passed to it
        This API endpoint needs Authorization header to carry its transaction
        Its value corresponds to the "api_key" column in "eg_whitelabel_clients"

        Structure of JSON is expected in POST body:
        {
            "product_id": <int>
            "user_info": {
                "name"      :   <str>
                "email"     :   <str>
                "phone"     :   <str>
                "picture"   :   <str>
            }
        }

        The part in "user_info" will be verified by the function: "validateSSOLoginEndpointResponse()"
        So make sure the format conforms to its standard.

        Its execution has following stages:
            STAGE 1: Check request authorization
            STAGE 2: POST body datastructure check
            STAGE 3: Get "package_id" FROM "proudct_id" present in JSON
            STAGE 4: Check if package is valid and coupons are available to activate this package
            STAGE 5: Get user id if already exists otherwise create user and get its id
            STAGE 6: Allot activation key and return response

        Note: Earlier "STAGE 6" was happening over a network request call by function "allotActivationKeyFunc" defined in "sso_utils.py"
              However it was having some un-predicatble behaviour like network request getting stuck and ending in timed out state.
              Hence to keep the process faster and robust we are directly updating in database from here. This has dis-adavatages like logic being repeated,
              but has to be done for now due to time and developer constraints.
        '''

        # Standard response for this handler
        handler_response = {'status': False, 'msg': ''}

        #####################################################################
        # STAGE 1: Check request authorization
        authorization_key = self.request.headers.get("Authorization")
        if not authorization_key:
            handler_response['msg'] = "Unauthorized"
            self.set_status(401)
            return self.write(handler_response)

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT COUNT(1) AS valid_key FROM eg_whitelabel_clients WHERE id=$1 AND api_key=$2"
            resp = await connection.fetchval(q, self.eg_hosttable_prefix, authorization_key)
        if not resp:
            handler_response['msg'] = "Unauthorized"
            self.set_status(401)
            return self.write(handler_response)
        #####################################################################

        #####################################################################
        # STAGE 2: POST body datastructure check
        try:
            request_json = escape.json_decode(self.request.body)
        except:
            handler_response['msg'] = "Invalid JSON body"
            self.set_status(400)
            return self.write(handler_response)

        if not (request_json and isinstance(request_json, dict)):
            handler_response['msg'] = "Invalid JSON body"
            self.set_status(400)
            return self.write(handler_response) 

        if not (request_json.get('product_id') and isinstance(request_json.get('product_id'), int)):
            handler_response['msg'] = "Invalid product_id"
            self.set_status(400)
            return self.write(handler_response)

        if not (request_json.get('user_info') and isinstance(request_json.get('user_info'), dict)):
            handler_response['msg'] = "Invalid user_info"
            self.set_status(400)
            return self.write(handler_response)

        # We are wrapping the "user_info" DS to natively use the check by function "validateSSOLoginEndpointResponse()"
        wrapped_data = {'status': True, 'msg': '', 'user_info': request_json['user_info']}
        resp = validateSSOLoginEndpointResponse(wrapped_data)
        if not resp[0]:
            handler_response['msg'] = resp[1]
            self.set_status(400)
            return self.write(handler_response)
        #####################################################################

        #####################################################################
        # STAGE 3: Get "package_id" FROM "proudct_id" present in JSON
        # Adjust the offset present in the product id. (This offset was added into the actual "package_id" to produce "proudct_id" before sharing the catalog with client)
        # Its done to prevent leaking the actual primary key to client
        base_product_id_offset = 25111994
        package_id = request_json['product_id'] - base_product_id_offset
        #####################################################################

        #####################################################################
        # STAGE 4: Check if package is valid and coupons are available to activate this package
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT COUNT(1) FROM eg_%s_exam_package_wl_client WHERE ID=$1;" % self.eg_hosttable_prefix
            package_available = await connection.fetchval(q, package_id)
            if not package_available:
                handler_response['msg'] = "Invalid product_id"
                self.set_status(400)
                return self.write(handler_response)

            '''
            We use group "1008" as it has 2 properties:
                1. This is a special coupon group that is never used for activation key (the column value "activation_code_only" in table "eg_coupon_groups" is false).
                   Hence we can safely manage the coupons for these situations without actually affecting other coupon groups.
                2. All packages are mapped to this coupon group. Hence the client will only be bothered about the package that needs to be activated,
                   and not the coupon group that neess to be used. There will only be 1 currency for SSO based package activations, i.e. number of coupons in group "1008".
            '''
            coupon_group_code = '1008'
            q = '''
                SELECT coupongroup_id
                FROM eg_%s_coupons AS EC
                INNER JOIN eg_coupon_groups AS CG ON CG.ID = EC.coupongroup_id
                WHERE CG.group_code = $1
                      AND EC.activation_count < EC.total_issueable
                      AND EC.expiry_date > now() AT TIME ZONE 'UTC';
                ''' % self.eg_hosttable_prefix
            coupongroup_id = await connection.fetchval(q, coupon_group_code)
            if not coupongroup_id:
                handler_response['msg'] = "No coupons available for this product_id"
                self.set_status(400)
                return self.write(handler_response)
        #####################################################################

        #####################################################################
        # STAGE 5: Get user id if already exists otherwise create user and get its id
        oidc_fmt_user_info = verifiedSSORespToOIDCFmt(wrapped_data)
        user_id = await autoLoginSignupSSO(self, oidc_fmt_user_info, just_get_user_id=True)
        #####################################################################

        #####################################################################
        # STAGE 6: Allot activation key and return response
        txnid         = 'EG_%s%s' % (uuid4().hex[:9], str(random.randint(0,1000)))
        gateway_type  = '-'
        xda_device    = 'sso'
        amount        = 0

        # To reduce the latency of an API call we are currently replicating the service provided in "api.py" for payment
        async with self.settings['pool'].acquire() as connection:
            # Get xda_device_id from eg_xda_devices
            q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
            xda_device_id = await connection.fetchval(q, xda_device)

            # Get coupon code for this coupon group
            q = '''
                SELECT ID
                FROM eg_%s_coupons
                WHERE coupongroup_id=$1 AND activation_count < total_issueable AND expiry_date > now() AT TIME ZONE 'UTC'
                ORDER BY ID DESC LIMIT 1;
                ''' % self.eg_hosttable_prefix
            coupon_id = await connection.fetchval(q, coupongroup_id)

            '''
            TODO: It should be noted that the below logic will have a concurrency problem, where the same coupon might get activated twice
                  and needs to to be fixed
            '''
            async with connection.transaction():
                # Update transactions table
                q = '''
                    INSERT INTO eg_%s_payment_transactions
                        (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, android_app_package_version_id)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    RETURNING ID;
                    ''' % self.eg_hosttable_prefix
                transaction_id = await connection.fetchval(q, user_id, package_id, coupon_id, txnid, txnid, gateway_type, amount, xda_device_id, None)

                # Update coupon used count
                q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % self.eg_hosttable_prefix
                await connection.execute(q, coupon_id)

                # Updating eg_user_id_package_map
                # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
                q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % self.eg_hosttable_prefix
                await connection.execute(q, user_id, package_id, transaction_id)

        handler_response['status'] = True
        handler_response['msg'] = "Coupon allotted successfully"
        handler_response['transaction_id'] = txnid

        self.set_status(200)
        return self.write(handler_response)