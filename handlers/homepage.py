from tornado.web import RequestHandler

class HomePage(RequestHandler):
    def get(self):
        self.write('Cool')