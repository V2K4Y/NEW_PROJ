from .base import BaseHandler
import tornado.ioloop
from tornado.web import authenticated


class HomePage(BaseHandler):
    async def get(self):
        return self.render('homepage.html')


class ECatalog(BaseHandler):
    @authenticated
    async def get(self):
        self.render('ecatalog.html')


class TestApp(BaseHandler):
    @authenticated
    async def get(self):
        self.render('test_application.html')


class Quit(BaseHandler):
    @authenticated
    def get(self):
        tornado.ioloop.IOLoop().current().stop()


class Login(BaseHandler):
    def get(self):
        self.render("loginpage.html")