from tornado.web import RequestHandler
import tornado.ioloop

class HomePage(RequestHandler):
    async def get(self):
        return self.render('homepage.html')


class ECatalog(RequestHandler):
    async def get(self, a, b):
        self.render('ecatalog.html')


class Quit(RequestHandler):
    def get(self):
        tornado.ioloop.IOLoop().current().stop()