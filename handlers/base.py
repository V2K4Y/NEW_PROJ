from tornado.web import RequestHandler
from tornado.ioloop import IOLoop
from uuid import uuid4
from datetime import datetime, timedelta


class BaseHandler(RequestHandler):
    # Over-riding the default behaviour as our authentication requires async call
    async def prepare(self):
        cookie_data = self.get_secure_cookie("eg_user", max_age_days=0.25)
        if cookie_data:
            user_id, c_token = cookie_data.decode().split(";")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT token FROM eg_login_session WHERE user_id=%s;" % user_id
                    token = await connection.fetchval(q)
                    self.settings['log'].info(" ## DB_CALL: Verifying login session from eg_login_session.")
            if token == c_token:
                self.current_user = user_id

    async def set_current_user(self, user_id):
        # This sets the session in database, and also sets cookie in user's browser
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Delete any pre-existing token for that user
                q = "DELETE FROM eg_login_session WHERE user_id=%s" % user_id
                await connection.execute(q)
                # Set the new token for that user
                # Asynchronicity unverified, hence running in executor
                token = await IOLoop.current().run_in_executor(None, uuid4)
                token = token.hex
                q = "INSERT INTO eg_login_session (user_id, token) VALUES(%s, '%s');" % (
                    user_id, token)
                await connection.execute(q)
        cookie_data = "%s;%s" % (user_id, token)
        self.set_secure_cookie("eg_user", cookie_data, expires_days=0.25)

    async def logout_current_user(self):
        cookie_data = self.get_secure_cookie("user_id")
        user_id = cookie_data.split(";")[0]
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Delete any pre-existing token for that user
                q = "DELETE FROM eg_login_session WHERE user_id=%s" % user_id
                await connection.execute(q)
        # Expire the cookie
        self.clear_cookie("user_id")
