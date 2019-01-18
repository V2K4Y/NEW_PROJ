from .global_user_base import GlobalUser_BaseHanndler
from .global_user_base import userLevel9


class Login(GlobalUser_BaseHanndler):
    def get(self):
        if self.current_user:
            self.redirect("/global_user")
        else:
            self.render("global_user/login.html")


class Logout(GlobalUser_BaseHanndler):
    @userLevel9
    async def get(self):
        await self.logout_current_user()
        self.redirect("/global_user/login")


class Homepage(GlobalUser_BaseHanndler):
    @userLevel9
    def get(self):
        self.render("global_user/homepage.html")


class Clients(GlobalUser_BaseHanndler):
    @userLevel9
    def get(self):
        self.render("global_user/clients.html")