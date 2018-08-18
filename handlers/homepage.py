from tornado.web import RequestHandler

class HomePage(RequestHandler):
    async def get(self):
        return self.render('homepage.html')