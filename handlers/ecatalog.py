from tornado.web import RequestHandler


class ECatalog(RequestHandler):
    async def get(self, a, b):
        self.render('ecatalog.html')
