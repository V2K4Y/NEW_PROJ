from tornado.web import RequestHandler

class ECatalog(RequestHandler):
    async def get(self):
        self.render('ecatalog.html')