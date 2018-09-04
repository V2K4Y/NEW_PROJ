from .base import BaseHandler, adminauthenticated
from tornado.web import escape


async def CreatePackageHelper(log, pool, L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, package_id=None, editing=False):
    if L2_id is None:
        # If L2_id is None, it will be applicable to all the L2 in that L1
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                res = await connection.fetch(q)
                log.info(" ## DB_CALL: Selecting all L2 ids for given L1 to active package.")
                L2_ids = [x['id'] for x in res]
    else:
        L2_ids = [L2_id]

    async with pool.acquire() as connection:
        async with connection.transaction():
            # If package_id is not known and editing is set to false, we create a new package in eg_exam_packages
            # Else we only need to update the mapping in eg_examid_package_map
            if package_id is None and not editing:
                q = '''
                    INSERT INTO
                        eg_exam_packages (pack_name, description, price, orig_price, pack_type, validity)
                    VALUES
                        ('%s', '%s', %s, %s, %s, %s)
                    RETURNING
                        ID
                    ''' % (package_name, description, price, orig_price, pack_type, validity)
                package_id = await connection.fetchval(q)
                log.info(" ## DB_CALL: Inserting newly created package in eg_exam_packages.")
            for x in L2_ids:
                q = '''
                INSERT INTO
                    eg_examid_package_map (exam_id, package_id)
                VALUES
                    (%s, %s)
                ''' % (x, package_id)
                await connection.execute(q)
                log.info(" ## DB_CALL: Assigning package map in eg_examid_package_map on L2_id: %s" % x)


#################################################
#################################################

class HomePage(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/homepage.html")


class PackageCreate(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/package_create.html")

    @adminauthenticated
    async def post(self):
        package_name = self.get_body_argument('package_name')
        description = self.get_body_argument('description')
        price = self.get_body_argument('price')
        orig_price = self.get_body_argument('orig_price')
        pack_type = self.get_body_argument('pack_type')
        validity = self.get_body_argument('validity')
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2', None)

        # Call helper function
        await CreatePackageHelper(self.settings['log'], self.settings['pool'], L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity)
        self.redirect("/admin/package_view")


class PackageView(BaseHandler):
    @adminauthenticated
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_exam_packages ORDER BY ID;"
                packages = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Checking existing packages in eg_exam_packages.")
                q = '''
                SELECT
                    EPM.package_id, E.exam_name
                FROM
                    eg_examid_package_map AS EPM
                INNER JOIN
                    eg_exams AS E
                ON
                    E.ID = EPM.exam_id
                WHERE
                    E.level=2;
                '''
                package_maps = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Checking exams on which package was apploicable.")
        package_map_reshaped = dict()
        for x in package_maps:
            pid = x['package_id']
            if pid in package_map_reshaped:
                package_map_reshaped[pid].append(x['exam_name'])
            else:
                package_map_reshaped[pid] = [x['exam_name']]
        self.render("admin/package_view.html", packages=packages, package_map=package_map_reshaped)


class PackageEdit(BaseHandler):
    '''
    Currently the Edit Existing Logic is based on following assumptions & limited by it:
        1. A package can be applied across all the L2_id of an L1_id
        2. A package can be applied to only 1 L2_id of an L1_id
    '''
    @adminauthenticated
    async def get(self):
        pack_id = self.get_argument("package_id")
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Finding the package details
                q = "SELECT * FROM eg_exam_packages WHERE ID=%s;" % pack_id
                package = await connection.fetchrow(q)
                self.settings['log'].info(" ## DB_CALL: Checking package details for editing.")
                # Find the L2 exams on which that package was applicable
                q = '''
                    SELECT
                        E.id, E.exam_name
                    FROM
                        eg_examid_package_map AS EPM
                    INNER JOIN
                        eg_exams AS E
                    ON
                        E.ID = EPM.exam_id
                    WHERE
                        EPM.package_id=%s AND level=2;
                    ''' % pack_id
                exam_ids = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Finding L2 on which given package was valid.")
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
                ''' % ','.join((str(x['id']) for x in exam_ids))
                parent_exam = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Finding L1 ids for the L2 on which package was active.")

        # As a package cannot be applied to more than 1 L1_id, its an exception
        if len(parent_exam) > 1:
            self.settings['log'].error("Multiple parent id to the current exam.")
            self.write("Error")
    
        # If 1 Id is there it is displayed as it is.
        # Otherwise if more than 1 exist, it means it has to be all. In which case None is passed and HTML shows that as all.
        print(parent_exam)
        print(exam_ids)
        L1 = parent_exam[0]
        L2 = exam_ids[0] if len(exam_ids) == 1 else None
        self.render("admin/package_edit.html", package=package, L1=L1, L2=L2)

    @adminauthenticated
    async def post(self):
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2', None)
        package_id = self.get_body_argument('package_id')
        package_name = self.get_body_argument('package_name')
        description = self.get_body_argument('description')
        price = self.get_body_argument('price')
        orig_price = self.get_body_argument('orig_price')
        pack_type = self.get_body_argument('pack_type')
        validity = self.get_body_argument('validity')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Updating existing details in eg_exam_packages
                q = '''
                    UPDATE
                        eg_exam_packages
                    SET
                        pack_name='%s',
                        description='%s',
                        price=%s,
                        orig_price=%s,
                        validity=%s
                    WHERE
                        ID=%s
                    ''' % (package_name, description, price, orig_price, validity, package_id)
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Updating package details in eg_exam_packages.")

                # Removing existing details in eg_examid_package_map
                q = "DELETE FROM eg_examid_package_map WHERE package_id=%s;" % package_id
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Deleting existing package maps in eg_examid_package_map.")

        # Added new maps to eg_examid_package_map
        if L2_id == 'all':
            L2_id = None    # None is interpreted as all the L2_ids under that L1
        await CreatePackageHelper(self.settings['log'], self.settings['pool'], L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, package_id, True)
        self.redirect("/admin/package_view")


class PackageDelete(BaseHandler):
    @adminauthenticated
    async def get(self):
        package_id = self.get_argument("package_id")
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "DELETE FROM eg_examid_package_map WHERE package_id=%s;" % package_id
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Deleting package mapping from eg_examid_package_map.")
                q = "DELETE FROM eg_exam_packages WHERE ID=%s;" % package_id
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Deleting package from eg_exam_packages.")
        self.redirect("/admin/package_view")

#################################################
#################################################


class UpdateL0(BaseHandler):
    @adminauthenticated
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 ORDER BY popularity;"
                res = await connection.fetch(q)
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateL1(BaseHandler):
    @adminauthenticated
    async def get(self):
        L0_id = self.get_argument('L0_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=%s AND level=1;" % L0_id
                res = await connection.fetch(q)
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateL2(BaseHandler):
    @adminauthenticated
    async def get(self):
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                res = await connection.fetch(q)
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))