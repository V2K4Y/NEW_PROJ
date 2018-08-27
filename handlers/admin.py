from .base import BaseHandler
from tornado.web import escape


class CreatePackage(BaseHandler):
    def get(self):
        self.render("admin/create_package.html")

    async def post(self):
        package_name = self.get_body_argument('package_name')
        description = self.get_body_argument('description')
        price = self.get_body_argument('price')
        validity = self.get_body_argument('validity')
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2', None)

        if L2_id is None:
            # If L2_id is None, it will be applicable to all the L2 in that L1
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT ID FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                    res = await connection.fetch(q)
                    L2_ids = [x['id'] for x in res]
        else:
            L2_ids = [L2_id]
    
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO
                        eg_exam_packages (pack_name, description, price, validity)
                    VALUES
                        ('%s', '%s', %s, %s)
                    RETURNING
                        ID
                    ''' % (package_name, description, price, validity)
                print(q)
                package_id = await connection.fetchval(q)
                for x in L2_ids:
                    q = '''
                    INSERT INTO
                        eg_examid_package_map (exam_id, package_id)
                    VALUES
                        (%s, %s)
                    ''' % (x, package_id)
                    await connection.execute(q)

        print(package_name)
        print(description)
        print(price, type(price))
        print(validity, type(validity))
        print(L1_id, repr(L1_id), type(L1_id))
        print(L2_id, repr(L2_id), type(L2_id))
        self.redirect("/admin/create_package")


class CheckExistingPackage(BaseHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_exam_packages;"
                res = await connection.fetch(q)
        self.render("admin/check_existing.html", packages=res)


class EditExisting(BaseHandler):
    '''
    Currently the Edit Existing Logic is based on following assumptions & limited by it:
        1. A package can be applied across all the L2_id of an L1_id
        2. A package can be applied to only 1 L2_id of an L1_id
    '''
    async def get(self):
        pack_id = self.get_argument("edit_id")
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Finding the package details
                q = "SELECT * FROM eg_exam_packages WHERE ID=%s;" % pack_id
                package = await connection.fetchrow(q)
                # Find the L2 exams on which that package was applicable
                q = "SELECT exam_id FROM eg_examid_package_map WHERE package_id=%s;" % pack_id
                exam_ids = await connection.fetch(q)
                # Find the parent of those L2 exams so that its easier to edit in the panels
                q = '''
                SELECT
                    ID, exam_name
                FROM
                    eg_exams
                WHERE
                    ID IN (
                        SELECT DISTINCT(parent_id) FROM eg_exams WHERE id IN (%s)
                    )
                AND level=1;
                ''' % ','.join((str(x['exam_id']) for x in exam_ids))
                print(q)
                parent_exam = await connection.fetch(q)
        print(package['pack_name'])

        # As a package cannot be applied to more than 1 L1_id, its an exception
        if len(parent_exam) > 1:
            self.settings['log'].error("Multiple parent id to the current exam.")
            self.write("Error")
    
        # If 1 Id is there it is displayed as it is.
        # Otherwise if more than 1 exist, it means it has to be all. In which case None is passed and HTML shows that as all.
        L1 = parent_exam[0]
        L2 = exam_ids[0] if len(exam_ids) == 1 else None
        self.render("admin/edit_existing.html", package=package, L1=L1, L2=L2)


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