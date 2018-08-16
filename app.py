import settings
import os, traceback
import tornado.web
import tornado.ioloop
import handlers


class Application(tornado.web.Application):
    def __init__(self, config):
        routes = [
            (r"/", handlers.homepage.HomePage),
			(r"/e", handlers.ecatalog.ECatalog),
            (r"/q", handlers.quit.Quit)
        ]
        tornado.web.Application.__init__(self, handlers=routes, **config)
        self.listen(os.getenv('APP_PORT'))


if __name__ == '__main__':
    config = tornado.ioloop.IOLoop.current().run_sync(settings.get)
    application = Application(config)
    try:
        tornado.ioloop.IOLoop.current().start()
    except KeyboardInterrupt:
        pass
    except Exception:
        traceback.print_exc()
    finally:
        tornado.ioloop.IOLoop.current().stop()
