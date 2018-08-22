import settings
import os
import traceback
import tornado.web
import tornado.ioloop
import handlers


class Application(tornado.web.Application):
    def __init__(self, config):
        routes = [
            (r"/", handlers.common.HomePage),
            (r"/ecatalog/[0-9]+/[a-zA-Z-]+", handlers.common.ECatalog),
            (r"/testapp/[0-9]+", handlers.common.TestApp),
            (r"/login", handlers.common.Login),
            (r"/api/v1/ecatalog/L1", handlers.api.EC_L1),
            (r"/api/v1/ecatalog/L2/(\d+)", handlers.api.EC_L2),
            (r"/api/v1/ecatalog/L3/(\d+)", handlers.api.EC_L3),
            (r"/api/v1/ecatalog/L4/(\d+)", handlers.api.EC_L4),
            (r"/api/v1/testapp/testget/([0-9]+)", handlers.api.TestApp),
            (r"/api/v1/testapp/testsubmit", handlers.api.TestEvaluation),
            (r"/api/v1/auth/login", handlers.api.LoginHandler),
            (r"/api/v1/auth/logout", handlers.api.LogoutHandler),
            (r"/q", handlers.common.Quit)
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
