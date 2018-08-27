from .base import BaseHandler
from tornado.web import escape


class CreatePackage(BaseHandler):
    def get(self):
        self.render("admin/create_package.html")

    def post(self):
        package_name = self.get_body_argument('package_name')
        description = self.get_body_argument('description')
        price = self.get_body_argument('price')
        validity = self.get_body_argument('validity')
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2', None)

        print(package_name)
        print(description)
        print(price, type(price))
        print(validity, type(validity))
        print(L1_id, repr(L1_id), type(L1_id))
        print(L2_id, repr(L2_id), type(L2_id))
        self.redirect("/admin/create_package")


class UpdateL1(BaseHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE level=1 ORDER BY exam_name;"
                res = await connection.fetch(q)
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateL2(BaseHandler):
    async def get(self):
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                res = await connection.fetch(q)
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))