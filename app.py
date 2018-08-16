import settings
import os
import traceback
import tornado.web
import tornado.ioloop
import handlers


class Application(tornado.web.Application):
    def __init__(self, config):
        routes = [
            (r"/", handlers.homepage.HomePage),
            (r"/ecatalog/([0-9]+)/(\w+)", handlers.ecatalog.ECatalog),
            (r"/api/v1/ecatalog/L2/([0-9]+)/(\w+)", handlers.api.EC_L2),
            (r"/api/v1/ecatalog/L3/([0-9]+)", handlers.api.EC_L3),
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
