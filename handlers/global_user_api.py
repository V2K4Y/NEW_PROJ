from .global_user_base import GlobalUser_BaseHanndler
from tornado.web import escape


class LoginHandler(GlobalUser_BaseHanndler):
    async def post(self):
        username = self.get_body_argument('username')
        password = self.get_body_argument('password')
        hpassword = self.hash_password(password)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if username.isdigit():
                    # Login using mobile number
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE user_phone=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username, hpassword)
                    self.settings['log'].info(" ## DB_CALL: Verifying user with phone.")
                else:
                    # Login using email
                    q = "SELECT ID, user_name, access_level FROM eg_global_users WHERE LOWER(user_email)=$1 AND user_pass=$2;"
                    res = await connection.fetchrow(q, username.lower(), hpassword)
                    self.settings['log'].info(" ## DB_CALL: Verifying user with mail.")
        if res:
            self.settings['log'].info(' >> Logged in')
            await self.set_current_user(res['id'], res['user_name'], res['access_level'])
            return self.write_api_response(1)
        else:
            self.settings['log'].info(' >> Incorrect credentials')
            return self.write_api_response("", False, "Incorrect credentials")