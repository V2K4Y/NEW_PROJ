from .base import BaseHandler
import tornado.ioloop
from tornado.web import authenticated


##############################################
# Login & Logout

class Login(BaseHandler):
    def get(self):
        self.render("login.html")

class Signup(BaseHandler):
    def get(self):
        self.render("signup.html")

##############################################
# Navigation from landing to e-catalog

class HomePage(BaseHandler):
    async def get(self):
        return self.render('homepage.html')


class ECatalog(BaseHandler):
    @authenticated
    async def get(self):
        self.render('ecatalog.html')


##############################################
# Test Application

class TestApp(BaseHandler):
    @authenticated
    async def get(self):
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
