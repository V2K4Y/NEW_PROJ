from tornado.web import RequestHandler
import sys

class Quit(RequestHandler):
    def get(self):
        sys.exit()