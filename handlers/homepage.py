from tornado.web import RequestHandler

class HomePage(RequestHandler):
    def get(self):
        self.render('homepage.html')