import settings
import os
import tornado.web
import tornado.ioloop
import handlers


class Application(tornado.web.Application):
    def __init__(self):
        routes = [
            (r"/", handlers.homepage.HomePage),
            (r"/q", handlers.quit.Quit)
        ]
        tornado.web.Application.__init__(self, handlers=routes, **settings.get())
        self.listen(os.getenv('PORT'))


if __name__ == '__main__':
    application = Application()
    try:
        tornado.ioloop.IOLoop.current().start()
    except KeyboardInterrupt:
        pass
