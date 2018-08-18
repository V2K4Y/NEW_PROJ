from tornado.web import RequestHandler
import tornado.ioloop


class HomePage(RequestHandler):
    async def get(self):
        return self.render('homepage.html')


class ECatalog(RequestHandler):
    async def get(self):
        self.render('ecatalog.html')


class TestApp(RequestHandler):
    async def get(self):
        self.render('testApplication.html')


class Quit(RequestHandler):
    def get(self):
        tornado.ioloop.IOLoop().current().stop()
