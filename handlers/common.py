from .base import BaseHandler
import tornado.ioloop
from tornado.web import authenticated


##############################################
# Login / Signup / Logout

class Login(BaseHandler):
    def get(self):
        self.render("login.html")

class Signup(BaseHandler):
    def get(self):
        self.render("signup.html")

class LogoutHandler(BaseHandler):
    @authenticated
    async def get(self):
        await self.logout_current_user()
        self.redirect("/")

##############################################
# Navigation from landing to e-catalog

class HomePage(BaseHandler):
    def get(self):
        if self.isMobile():
            return self.render('mobile/homepage.html')
        else:
            return self.render('homepage.html')


class ECatalog(BaseHandler):
    def get(self, ename):
        self.render('ecatalog.html', title=ename.title())


##############################################
# Test Application

class TestApp(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render('mobile/test_application_mobile.html')
        else:
            self.render('test_application.html')


##############################################
# Submitted Tests & Reports

class MyTests(BaseHandler):
    @authenticated
    def get(self):
        self.render("my_tests.html")


class MyReport(BaseHandler):
    @authenticated
    def get(self):
        self.render("test_report.html")


##############################################
# Buy exam package

class PackageDetails(BaseHandler):
    @authenticated
    def get(self, pack_id):
        self.render("package_details.html")

##############################################