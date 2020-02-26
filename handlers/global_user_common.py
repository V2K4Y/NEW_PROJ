from .global_user_base import GlobalUser_BaseHandler
from .global_user_base import userAccessRoleManager


class Login(GlobalUser_BaseHandler):
    def get(self):
        if self.current_user:
            self.redirect("/global_user")
        else:
            self.render("global_user/login.html")


class Logout(GlobalUser_BaseHandler):
    @userAccessRoleManager
    async def get(self):
        await self.logout_current_user()
        self.redirect("/global_user/login")


class Homepage(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/homepage.html")


class Clients(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/clients.html")


class UpcomingExams(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/upcoming_exams.html")


class ClientsPendingSettlement(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/clients_pending_settlement.html")


class Transactions(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/transactions.html")


class Revenue(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/revenue.html")


class AddClient(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/add_client.html")


class PaymentAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/payment_analytics.html")


class CohortAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/cohort_analytics.html")


class ExamBasedAnalytics(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/analytics/exam_based_analytics.html")
