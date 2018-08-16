from tornado.web import RequestHandler
import tornado.ioloop

class Quit(RequestHandler):
    def get(self):
        tornado.ioloop.IOLoop.current().stop()