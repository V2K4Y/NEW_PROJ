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


class PostSalesAutomation(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/post_sales_automation.html")


class ClientsPendingSettlement(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/clients_pending_settlement.html")


class WL_Client_Analytics_Sales(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        action = self.get_argument('action', None)
        if action == 'get_settlement_details':
            self.render("global_user/wl_client_analytics/settlement.html")
        else:
            self.render("global_user/wl_client_analytics/sales.html")


class WL_Client_Analytics_Earnings(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/wl_client_analytics/earnings.html")


class Sales_Team_Target(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/sales_team/target.html")


class Sales_Team_Performance(GlobalUser_BaseHandler):
    @userAccessRoleManager
    def get(self):
        self.render("global_user/sales_team/performance.html")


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
