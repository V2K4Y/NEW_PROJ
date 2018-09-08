from .base import BaseHandler, adminauthenticated
from tornado.web import escape
from tornado.ioloop import IOLoop
import random
from uuid import uuid4

async def CreatePackageHelper(log, pool, L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, visibility):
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
            # Insert new package into eg_exam_packages
            q = '''
                INSERT INTO
                    eg_exam_packages (pack_name, description, price, orig_price, pack_type, validity, visibility)
                VALUES
                    ('%s', '%s', %s, %s, %s, %s, %s)
                RETURNING
                    ID
                ''' % (package_name, description, price, orig_price, pack_type, validity, visibility)
            package_id = await connection.fetchval(q)
            log.info(" ## DB_CALL: Inserting newly created package in eg_exam_packages.")
            # Update the package mappings in eg_examid_package_map
            for x in L2_ids:
                q = '''
                INSERT INTO
                    eg_examid_package_map (exam_id, package_id)
                VALUES
                    (%s, %s)
                ''' % (x, package_id)
                await connection.execute(q)
                log.info(" ## DB_CALL: Assigning package map in eg_examid_package_map on L2_id: %s" % x)


async def EditPackageHelper(log, pool, pack_id, L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, visibility):
    # If L2_id is None, it will be applicable to all the L2 in that L1
    # If L2_id was 'all', it means everyone was already in the list, in which case populate L2 again with real values.
    if L2_id  == 'all' or L2_id is None:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                res = await connection.fetch(q)
                log.info(" ## DB_CALL: Selecting all L2 ids for given L1 to active package.")
                L2_ids = [x['id'] for x in res]
    else:
        L2_ids = [int(L2_id)]

     # Updated the package details in eg_exam_packages
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
            UPDATE 
                eg_exam_packages
            SET
                pack_name=$2,
                description=$3,
                price=$4,
                orig_price=$5,
                pack_type=$6,
                validity=$7,
                visibility=$8
            WHERE
                ID=$1
            '''
            await connection.execute(q, int(pack_id), package_name, description, float(price), float(orig_price), int(pack_type), int(validity), int(visibility))
            log.info(" ## DB_CALL: Upadted package details in eg_exam_packages for pack: %s" % package_name)
            # Find out the older package mappings
            q = "SELECT ID, exam_id FROM eg_examid_package_map WHERE package_id=$1"
            alloted_ids = await connection.fetch(q, int(pack_id))

        print('Alloted:', alloted_ids)
        # Find if old connections need deletions from eg_examid_package_map and delete that ID
        to_delete = []
        for x in alloted_ids:
            if x['exam_id'] not in L2_ids:
                to_delete.append(x['id'])
        if to_delete:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    for x in to_delete:
                        q = "DELETE FROM eg_examid_package_map WHERE ID=$1"
                        await connection.execute(q, x)
                        log.info(" ## DB_CALL: Deleted package (%s) connection with exam_id: %s" % (package_name, x))
        print('to delete:', to_delete)
        # Find if new connections need to be set in eg_examid_package_map and set to new exam_id
        to_add = []
        for x in L2_ids:
            already_exists = False
            for y in alloted_ids:
                if x == y['exam_id']:
                    already_exists = True
                    break
            if not already_exists:
                to_add.append(x)
        print('to add:', to_add)
        if to_add:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    for x in to_add:
                        q = "INSERT INTO eg_examid_package_map (exam_id, package_id) VALUES ($1, $2)"
                        await connection.execute(q, int(x), int(pack_id))
                        log.info(" ## DB_CALL: Added package (%s) connection with exam_id: %s" % (package_name, x))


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
        visibility = self.get_body_argument('visibility')
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2', None)

        # Call helper function
        await CreatePackageHelper(self.settings['log'], self.settings['pool'], L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, visibility)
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
                self.settings['log'].info(" ## DB_CALL: Checking exams on which package was applicable.")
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
        visibility = self.get_body_argument('visibility')

        # Call helper function
        await EditPackageHelper(self.settings['log'], self.settings['pool'], package_id, L1_id, L2_id, package_name, description, price, orig_price, pack_type, validity, visibility)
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


class PackageAllot(BaseHandler):
    @adminauthenticated
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_users ORDER BY user_name;"
                users = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Deleting package mapping from eg_examid_package_map.")
        self.render("admin/package_allot.html", users=users)

    @adminauthenticated
    async def post(self):
        pack_id = self.get_body_argument('pack')
        user_id = self.get_body_argument('us')
        token = await IOLoop.current().run_in_executor(None, uuid4)
        token = token.hex
        txnid = 'EG_%s_%s' % (token, str(random.randint(0,10000)))
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Getting package information
                q = "SELECT price FROM eg_exam_packages WHERE ID=%s" % pack_id
                price = await connection.fetchval(q)
                self.settings['log'].info(" ## DB_CALL: Getting package details for pack %s." % pack_id)
                # Updaing eg_payment_transactions
                q = "INSERT INTO eg_payment_transactions (user_id, txnid, amount) VALUES (%s, '%s', %s) RETURNING ID;" % (user_id, txnid, price)
                transaction_id = await connection.fetchval(q)
                self.settings['log'].info(" ## DB_CALL: Updated eg_payment_transactions for txnid %s." % txnid)
                # Updating eg_user_id_package_map
                q = "INSERT INTO eg_user_id_package_map (user_id, package_id, transaction_id) VALUES (%s, %s, '%s');" % (user_id, pack_id, transaction_id)
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Updated eg_user_id_package_map for user %s and package %s" % (user_id, pack_id))
        self.redirect("/admin")


class TestMetaEdit(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render('admin/testmeta_edit.html')
    
    @adminauthenticated
    async def post(self):
        L5_id = self.get_body_argument('L5')
        test_free = self.get_body_argument('test_free', '0')
        pass_applicable = self.get_body_argument('pass_applicable', '0')
        # Converting varibles into required datatype
        L5_id = int(L5_id)
        test_free = bool(int(test_free))
        pass_applicable = bool(int(pass_applicable))
        ##########
        print(L5_id, repr(test_free), repr(pass_applicable))
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_test_meta SET test_free=$1, pass_applicable=$2 WHERE ID=$3"
                await connection.execute(q, test_free, pass_applicable, L5_id)
        return self.redirect("/admin/testmeta_edit")


class SpecialPassStat(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/stats.html")

#################################################
#################################################


class UpdateAjaxL0(BaseHandler):
    @adminauthenticated
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 ORDER BY popularity;"
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL0 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL1(BaseHandler):
    @adminauthenticated
    async def get(self):
        L0_id = self.get_argument('L0_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=%s AND level=1;" % L0_id
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL1 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL2(BaseHandler):
    @adminauthenticated
    async def get(self):
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=%s AND level=2;" % L1_id
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL3(BaseHandler):
    @adminauthenticated
    async def get(self):
        L2_id = self.get_argument('L2_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=%s AND level=3;" % L2_id
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL4(BaseHandler):
    @adminauthenticated
    async def get(self):
        L3_id = self.get_argument('L3_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;" % L3_id
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL5(BaseHandler):
    @adminauthenticated
    async def get(self):
        L4_id = self.get_argument('L4_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, test_name FROM eg_tests WHERE section_id=%s;" % L4_id
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['test_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxTestMeta(BaseHandler):
    @adminauthenticated
    async def get(self):
        L5_id = self.get_argument('L5_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT test_free, pass_applicable FROM eg_test_meta WHERE ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))
        data = {'test_free': res['test_free'], 'pass_applicable': res['pass_applicable']}
        print(data)
        self.write(data)


class UpdateAjaxPackages(BaseHandler):
    @adminauthenticated
    async def get(self):
        L2_id = self.get_argument('L2_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT
                        EP.ID, EP.pack_name, EP.price, EP.orig_price, EP.validity, EP.description
                    FROM
                        eg_exam_packages AS EP
                    INNER JOIN
                        eg_examid_package_map AS EPM
                    ON
                        EP.ID = EPM.package_id
                    WHERE
                        EPM.exam_id=%s
                    ''' % L2_id
                packages = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdatePack ajax.")
        def getSelectVal(x):
            a = "%s | %s | %s | %s | %s" % (x['pack_name'], x['price'], x['orig_price'], x['validity'], x['description'])
            return a
        data = [(x['id'], getSelectVal(x)) for x in packages]
        self.write(escape.json_encode(data))


class updateAjaxSpecialPackageList(BaseHandler):
    @adminauthenticated
    async def get(self):
        test_type = self.get_argument('test_type')
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT
                        X.exam_id, E.exam_name, X.total
                    FROM
                        eg_exams AS E
                    INNER JOIN
                    (
                        SELECT 
                            L4.exam_id, 
                            SUM(L5.total) AS total 
                        FROM 
                            eg_sections AS L4 
                        INNER JOIN (
                            SELECT
                                section_id,
                                Count(*) AS total
                            FROM
                                eg_tests AS ET 
                            INNER JOIN
                                eg_test_meta
                            AS
                                ETM
                            ON
                                ETM.ID = ET.ID
                            WHERE
                                ETM.%s = true
                            GROUP BY
                                ET.section_id
                        )
                        AS
                            L5
                        ON
                            L4.ID = L5.section_id
                        WHERE
                            L4.exam_id
                        IN (
                            SELECT
                                id
                            FROM
                                eg_exams
                            WHERE
                                level = 2
                            AND
                                parent_id = $1
                            )
                        GROUP BY
                            L4.exam_id
                    ) AS X
                    ON
                        X.exam_id = E.ID
                '''
                res = await connection.fetch(q % (test_type), int(L1_id))
        base = '''
        <table border="1" width="1000" align="center">
            <tr>
                <th style="text-align: center;">L2 ID</th>
                <th style="text-align: center;">Exam Name</th>
                <th style="text-align: center;">Total</th>
            </tr>
            %s
        </table>
        '''
        temp = ""
        for x in res:
            temp += "<tr><td>%s</td><td>%s</td><td>%s</td></tr>" % (x['exam_id'], x['exam_name'], x['total'])
        base = base % temp
        self.write(base)