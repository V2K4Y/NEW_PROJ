from .global_user_base import GlobalUser_BaseHandler
from .global_user_base import userLevel9


class Login(GlobalUser_BaseHandler):
    def get(self):
        if self.current_user:
            self.redirect("/global_user")
        else:
            self.render("global_user/login.html")


class Logout(GlobalUser_BaseHandler):
    @userLevel9
    async def get(self):
        await self.logout_current_user()
        self.redirect("/global_user/login")


class Homepage(GlobalUser_BaseHandler):
    @userLevel9
    def get(self):
        self.render("global_user/homepage.html")


class Clients(GlobalUser_BaseHandler):
    @userLevel9
    def get(self):
        self.render("global_user/clients.html")


class ClientsPendingSettlement(GlobalUser_BaseHandler):
    @userLevel9
    def get(self):
        self.render("global_user/clients_pending_settlement.html")


class Revenue(GlobalUser_BaseHandler):
    @userLevel9
    def get(self):
        self.render("global_user/revenue.html")


class AddClient(GlobalUser_BaseHandler):
    @userLevel9
    def get(self):
        self.render("global_user/add_client.html")