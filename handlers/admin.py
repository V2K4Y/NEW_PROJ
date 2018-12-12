from .base import BaseHandler, adminauthenticated, userLevel7, userLevel6
from tornado.web import escape
from tornado.ioloop import IOLoop
import random, os, re
from uuid import uuid4
from hashlib import sha256
from settings import replaceImage, replaceSupSub, decodeLanguageCode
from base64 import urlsafe_b64encode, urlsafe_b64decode
from datetime import datetime
from tornado.web import escape, HTTPError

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
    @userLevel7
    def get(self):
        self.render("admin/homepage.html")


class UserCreate(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/user_create.html")

    @userLevel6
    async def post(self):
        user_name = await self.sanitize_input(self.get_body_argument('user_name'))
        user_phone = self.get_body_argument('user_phone')
        user_email = await self.sanitize_input(self.get_body_argument('user_email'))
        user_pass = await self.sanitize_input(self.get_body_argument('user_pass'))
        state = self.get_body_argument('state')
        city = self.get_body_argument('city')
        qualification = self.get_body_argument('qualification')

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Phone Check
                q = "SELECT COUNT(1) FROM eg_users WHERE user_phone=$1;"
                if await connection.fetchval(q, user_phone):
                    self.settings['log'].info(" >> Phone number already registered with user.")
                    return self.write('<h1>Phone number already registered with user.</h1>')
                # Email Check
                q = "SELECT COUNT(1) FROM eg_users WHERE user_email=$1;"
                if await connection.fetchval(q, user_email):
                    self.settings['log'].info(" >> Email already registered with user.")
                    return self.write('<h1>Email already registered with user.</h1>')
                ####################################
                # Insert into eg_users
                q = "INSERT INTO eg_users (user_name, user_email, user_pass, user_phone) VALUES ($1, $2, $3, $4) RETURNING ID;"
                uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone)
                # Insert into eg_usermeta
                q = "INSERT INTO eg_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', $2), \
                                                                                    ($1, 'state', $3), \
                                                                                    ($1, 'qualification', $4), \
                                                                                    ($1, 'coi', '[]'), \
                                                                                    ($1, 'profile_pic', '');"
                await connection.execute(q, uid, city, state, qualification)
        self.redirect("/admin")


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
    @userLevel6
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_%s_users ORDER BY user_name;" % self.eg_hosttable_prefix
                users = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Deleting package mapping from eg_examid_package_map.")
        self.render("admin/package_allot.html", users=users)

    @userLevel6
    async def post(self):
        pack_id = int(self.get_body_argument('pack'))
        user_id = int(self.get_body_argument('us'))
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
                q = "INSERT INTO eg_%s_payment_transactions (user_id, txnid, amount) VALUES ($1, $2, $3) RETURNING ID;" % self.eg_hosttable_prefix
                transaction_id = await connection.fetchval(q, user_id, txnid, price)
                self.settings['log'].info(" ## DB_CALL: Updated eg_payment_transactions for txnid %s." % txnid)
                # Updating eg_user_id_package_map
                q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % self.eg_hosttable_prefix
                await connection.execute(q, user_id, pack_id, transaction_id)
                self.settings['log'].info(" ## DB_CALL: Updated eg_user_id_package_map for user %s and package %s" % (user_id, pack_id))
        self.redirect("/admin")


class TestMetaEdit(BaseHandler):
    @userLevel6
    def get(self):
        self.render('admin/testmeta_edit.html')

    @userLevel6
    async def post(self):
        L5_id = self.get_body_argument('L5')
        test_free = self.get_body_argument('test_free', '0')
        pass_applicable = self.get_body_argument('pass_applicable', '0')
        visible = self.get_body_argument('visible', '0')
        # Converting varibles into required datatype
        L5_id = int(L5_id)
        test_free = bool(int(test_free))
        pass_applicable = bool(int(pass_applicable))
        visible = bool(int(visible))
        ##########
        print(L5_id, repr(test_free), repr(pass_applicable))
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_test_meta SET test_free=$1, pass_applicable=$2, visible=$3 WHERE ID=$4"
                await connection.execute(q, test_free, pass_applicable, visible, L5_id)
        return self.redirect("/admin/testmeta_edit")


class SpecialPassStat(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/stats.html")


class QuestionDelete(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/question_delete.html")
    
    @userLevel6
    async def post(self):
        L5_id = self.get_body_argument('L5')
        L5_Section = self.get_body_argument('L5_Section')
        qid = self.get_body_argument('qid')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT qdata, answer, sect_data FROM eg_tests WHERE ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))

        # JSON parse
        qdata = escape.json_decode(res['qdata'])
        answer = escape.json_decode(res['answer'])
        sect_data = escape.json_decode(res['sect_data'])

        # Delete in 'qdata' & update in sect_data if adjustment required
        for section in qdata['sec_details']:
            sec_id = section['sec_id']
            if sec_id == L5_Section:
                del_idx = None
                for idx, que in enumerate(section['sec_questions']):
                    if que['qid'] == qid:
                        del_idx = idx
                        break
                if del_idx is not None:
                    # Pop the question
                    pq = section['sec_questions'].pop(del_idx)
                    # Update 'q_count' & 'max_marks' in sect_data
                    sect_data[L5_Section]['q_count'] -= 1
                    sect_data[L5_Section]['max_marks'] -= pq['max_marks']
                    break

        # Delete in 'answer'
        answer[L5_Section].pop(qid, None)

        # Update database
        qdata = escape.json_encode(qdata)
        answer = escape.json_encode(answer)
        sect_data = escape.json_encode(sect_data)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET qdata=$1, answer=$2, sect_data=$3 WHERE ID=$4;"
                await connection.execute(q, qdata, answer, sect_data, int(L5_id))
        self.redirect("/admin/q_delete")


class TaxonomyCreateHome(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy_home.html")


class RenderTest(BaseHandler):
    '''
    The main idea behind this is to assist the content team in viewing tests,
    that aren't visible to the world, but should be reviewed before it goes live.
    '''
    @userLevel7
    def get(self):
        self.render("admin/render_test.html")
    
    @userLevel7
    def post(self):
        L5_id = self.get_body_argument('L5')
        if not L5_id.isdigit():
            return self.write("<h1>Invalid Value</h1>")
        self.redirect("/testapp/%s" % L5_id)


#################################################
#################################################
# Create Taxonomy

'''
L1 & L2 should be kept admin authenticaed because, any name chamge at this level would also
require package name updates, which content team is not aware of.
'''
class TaxonomyCreateL1(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L1.html")

    @adminauthenticated
    async def post(self):
        L0_id = self.get_body_argument('L0')
        L1_name = self.get_body_argument('L1_name')

        # Checks
        if not L0_id.isdigit():
            return self.write("<h1>Invalid L0_id</h1>")
        # Conversion
        L0_id = int(L0_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=1;"
                count = await connection.fetchval(q, L1_name, L0_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L1_name: %s" % L1_name)
                if count > 0:
                    return self.write("<h1>L1_name '%s' already exists for L0_id: %s</h1>" % (L1_name, L0_id))

                # If unique then add
                q = "INSERT INTO eg_exams (exam_name, parent_id, level) VALUES ($1, $2, 1);"
                await connection.execute(q, L1_name, L0_id)
        self.redirect("/admin/taxonomy_home")


class TaxonomyCreateL2(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L2.html")

    @adminauthenticated
    async def post(self):
        L1_id = self.get_body_argument('L1')
        L2_name = self.get_body_argument('L2_name')

        # Checks
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        # Conversion
        L1_id = int(L1_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=2;"
                count = await connection.fetchval(q, L2_name, L1_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L2_name: %s" % L2_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L2_name, L1_id))

                # If unique then add
                q = "INSERT INTO eg_exams (exam_name, parent_id, level) VALUES ($1, $2, 2);"
                await connection.execute(q, L2_name, L1_id)
        self.redirect("/admin/taxonomy_home")


class TaxonomyCreateL3(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L3.html")

    @userLevel6
    async def post(self):
        L2_id = self.get_body_argument('L2')
        L3_name = self.get_body_argument('L3_name')

        # Checks
        if not L2_id.isdigit():
            return self.write("<h1>Invalid L2_id</h1>")
        # Conversion
        L2_id = int(L2_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_sections WHERE section_name=$1 AND exam_id=$2 AND level=3;"
                count = await connection.fetchval(q, L3_name, L2_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L3_name: %s" % L3_name)
                if count > 0:
                    return self.write("<h1>L3_name '%s' already exists for L2_id: %s</h1>" % (L3_name, L2_id))

                # If unique then add
                q = "INSERT INTO eg_sections (section_name, exam_id, level) VALUES ($1, $2, 3);"
                await connection.execute(q, L3_name, L2_id)
        self.redirect("/admin/taxonomy_home")


class TaxonomyCreateL4(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L4.html")
    
    @userLevel6
    async def post(self):
        L2_id = self.get_body_argument('L2')
        L3_id = self.get_body_argument('L3')
        L4_name = self.get_body_argument('L4_name')

        # Checks
        if not L2_id.isdigit():
            return self.write("<h1>Invalid L2_id</h1>")
        if not L3_id.isdigit():
            return self.write("<h1>Invalid L3_id</h1>")

        # Conversion
        L2_id = int(L2_id)
        L3_id = int(L3_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_sections WHERE section_name=$1 AND parent_id=$2 AND level=4;"
                count = await connection.fetchval(q, L4_name, L3_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L4_name: %s" % L4_name)
                if count > 0:
                    return self.write("<h1>L4_name '%s' already exists for L3_id: %s</h1>" % (L4_name, L3_id))
            
                # If unique then add
                q = "INSERT INTO eg_sections (section_name, parent_id, exam_id, level) VALUES ($1, $2, $3, 4);"
                await connection.execute(q, L4_name, L3_id, L2_id)
        self.redirect("/admin")


#################################################
#################################################
# Rename Taxonomy

'''
L1 & L2 should be kept admin authenticaed because, any name chamge at this level would also
require package name updates, which content team is not aware of.
'''
class TaxonomyRenameL1(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L1.html")

    @adminauthenticated
    async def post(self):
        L0_id = self.get_body_argument('L0')
        L1_id = self.get_body_argument('L1')
        L1_new_name = self.get_body_argument('L1_new_name')

        # Checks
        if not L0_id.isdigit():
            return self.write("<h1>Invalid L0_id</h1>")
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        # Conversion
        L0_id = int(L0_id)
        L1_id = int(L1_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=1;"
                count = await connection.fetchval(q, L1_new_name, L0_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L1_name: %s" % L1_new_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L1_new_name, L0_id))

                # If unique then add
                q = "UPDATE eg_exams SET exam_name=$1 WHERE ID=$2;"
                await connection.execute(q, L1_new_name, L1_id)
        self.redirect("/admin/taxonomy_rename/L1")


class TaxonomyRenameL2(BaseHandler):
    @adminauthenticated
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L2.html")

    @adminauthenticated
    async def post(self):
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2')
        L2_new_name = self.get_body_argument('L2_new_name')

        # Checks
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        if not L2_id.isdigit():
            return self.write("<h1>Invalid L2_id</h1>")
        # Conversion
        L1_id = int(L1_id)
        L2_id = int(L2_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=2;"
                count = await connection.fetchval(q, L2_new_name, L1_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L2_name: %s" % L2_new_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L2_new_name, L1_id))

                # If unique then add
                q = "UPDATE eg_exams SET exam_name=$1 WHERE ID=$2;"
                await connection.execute(q, L2_new_name, L2_id)
        self.redirect("/admin/taxonomy_rename/L2")


class TaxonomyRenameL3(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L3.html")

    @userLevel6
    async def post(self):
        L2_id = self.get_body_argument('L2')
        L3_id = self.get_body_argument('L3')
        L3_new_name = self.get_body_argument('L3_new_name')

        # Checks
        if not L2_id.isdigit():
            return self.write("<h1>Invalid L2_id</h1>")
        if not L3_id.isdigit():
            return self.write("<h1>Invalid L3_id</h1>")
        # Conversion
        L2_id = int(L2_id)
        L3_id = int(L3_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_sections WHERE section_name=$1 AND exam_id=$2 AND level=3;"
                count = await connection.fetchval(q, L3_new_name, L2_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L3_name: %s" % L3_new_name)
                if count > 0:
                    return self.write("<h1>L3_name '%s' already exists for L2_id: %s</h1>" % (L3_new_name, L2_id))
                
                # If unique then update
                q = "UPDATE eg_sections SET section_name=$1 WHERE ID=$2;"
                await connection.execute(q, L3_new_name, L3_id)
        self.redirect("/admin/taxonomy_rename/L3")


class TaxonomyRenameL4(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L4.html")

    @userLevel6
    async def post(self):
        L3_id = self.get_body_argument('L3')
        L4_id = self.get_body_argument('L4')
        L4_new_name = self.get_body_argument('L4_new_name')

        # Checks
        if not L3_id.isdigit():
            return self.write("<h1>Invalid L3_id</h1>")
        if not L4_id.isdigit():
            return self.write("<h1>Invalid L4_id</h1>")
        # Conversion
        L3_id = int(L3_id)
        L4_id = int(L4_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_sections WHERE section_name=$1 AND parent_id=$2 AND level=4;"
                count = await connection.fetchval(q, L4_new_name, L3_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L4_name: %s" % L4_new_name)
                if count > 0:
                    return self.write("<h1>L4_name '%s' already exists for L3_id: %s</h1>" % (L4_new_name, L3_id))

                # If unique then update
                q = "UPDATE eg_sections SET section_name=$1 WHERE ID=$2;"
                await connection.execute(q, L4_new_name, L4_id)
        self.redirect("/admin/taxonomy_rename/L4")


class TaxonomyRenameL5(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L5.html")

    @userLevel6
    async def post(self):
        L4_id = self.get_body_argument('L4')
        L5_id = self.get_body_argument('L5')
        L5_new_name = self.get_body_argument('L5_new_name')

        # Checks
        if not L4_id.isdigit():
            return self.write("<h1>Invalid L4_id</h1>")
        if not L5_id.isdigit():
            return self.write("<h1>Invalid L5_id</h1>")
        # Conversion
        L4_id = int(L4_id)
        L5_id = int(L5_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT COUNT(1) FROM eg_tests WHERE test_name=$1 AND section_id=$2;"
                count = await connection.fetchval(q, L5_new_name, L4_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for test_name: %s" % L5_new_name)
                if count > 0:
                    return self.write("<h1>L5_name '%s' already exists for L4_id: %s</h1>" % (L5_new_name, L4_id))

                # If unique then update
                '''
                Again mentioning that the test_name which occurs inside 'qdata' is only meant for internal purpose only,
                ans should be preserved.
                Hence this update only modifies the name in the table column.
                '''
                q = "UPDATE eg_tests SET test_name=$1 WHERE ID=$2;"
                await connection.execute(q, L5_new_name, L5_id)
        self.redirect("/admin/taxonomy_rename/L5")


#################################################
#################################################
# Reorder Taxonomy

class TaxonomyReorder(BaseHandler):
    @userLevel6
    def get(self):
        if self.get_argument('L1', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L1.html")
        elif self.get_argument('L2', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L2.html")
        elif self.get_argument('L3', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L3.html")
        elif self.get_argument('L4', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L4.html")
        elif self.get_argument('L5', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L5.html")
    
    @userLevel6
    async def post(self):
        # Ids is base64 encoded just so that the list of ids could be submitted by a normal "text" input form by POST request.
        key = self.get_argument('key')
        ids_encoded = urlsafe_b64decode(self.get_body_argument('ids').encode())
        ids = escape.json_decode(ids_encoded)
        data = [(i, int(self.get_body_argument(str(i)))) for i in ids]

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if key == 'L1':
                    for exid, popularity in data:
                        q = "UPDATE eg_exams SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
                if key == 'L2':
                    for exid, popularity in data:
                        q = "UPDATE eg_exams SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
                elif key == 'L3':
                    for exid, popularity in data:
                        q = "UPDATE eg_sections SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
                elif key == 'L4':
                    for exid, popularity in data:
                        q = "UPDATE eg_sections SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
                elif key == 'L5':
                    for exid, popularity in data:
                        q = "UPDATE eg_test_meta SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
        return self.redirect("/admin/taxonomy_home")


#################################################
#################################################
# Coupons

class CouponsHome(BaseHandler):
    @userLevel6
    def get(self):
        self.render("admin/coupons_home.html")


class CouponsGroupCheck(BaseHandler):
    @userLevel6
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_coupon_groups;"
                groups = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Checking coupon groups in eg_coupon_groups")
        _groups = []
        for group in groups:
            _groups.append({
                'id': group['id'],
                'group_name' : group['group_name'],
                'group_code' : group['group_code'],
                'date_created' : datetime.strftime(group['date_created'], "%d %b %Y %I:%M:%S %p"),
                'description' : group['description']
            })
        self.render("admin/coupons/group_check.html", groups=_groups)


class CouponsActiveCount(BaseHandler):
    @userLevel6
    async def get(self):
        insight = []
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT
                        CG.ID, CG.group_name, CG.group_code, AC.active_count, TC.total_count
                    FROM
                        eg_coupon_groups AS CG
                    INNER JOIN (
                        SELECT
                            coupongroup_id , COUNT(coupongroup_id) AS total_count
                        FROM
                            eg_coupons
                        GROUP BY
                            coupongroup_id
                    ) AS TC
                    ON
                        TC.coupongroup_id = CG.ID
                    INNER JOIN (
                        SELECT
                            coupongroup_id , COUNT(coupongroup_id) AS active_count
                        FROM
                            eg_coupons
                        WHERE
                            activation_count < total_issueable
                        AND
                            expiry_date > now() AT TIME ZONE 'UTC'
                        GROUP BY
                            coupongroup_id
                    ) AS AC
                    ON
                        AC.coupongroup_id = CG.ID;
                    '''
                insight = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Gathering coupon insights")
        self.render("admin/coupons/active_count.html", insight=insight)


class CouponCheckBySerialRange(BaseHandler):
    @userLevel6
    async def get(self):
        self.render("admin/coupons/checkbyrange.html")

    @userLevel6
    async def post(self):
        serial_start = self.get_argument('serial_start')
        serial_end = self.get_argument('serial_end')
        # Check 1
        if not serial_start.isdigit() or not serial_end.isdigit():
            return self.write("<h1>Invalid Serial values</h1>")
        serial_start, serial_end = int(serial_start), int(serial_end)
        # Check 2
        if serial_start > serial_end:
            return self.write("<h1>Start ID cannot be more than End ID</h1>")
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_coupons WHERE local_id >= $1 AND local_id <= $2 ORDER BY local_id;"
                res = await connection.fetch(q, serial_start, serial_end)
        data = []
        for r in res:
            # '1' signifies that coupon is used
            if r['activation_count'] >= r['total_issueable']:
                data.append([r['local_id'], 1])
            else:
                data.append([r['local_id'], 0])
        self.write(escape.json_encode(data))

#################################################
#################################################


class UpdateAjaxL0(BaseHandler):
    @userLevel7
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 ORDER BY popularity;"
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL0 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL1(BaseHandler):
    @userLevel7
    async def get(self):
        L0_id = self.get_argument('L0_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=1;"
                res = await connection.fetch(q, int(L0_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL1 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL2(BaseHandler):
    @userLevel7
    async def get(self):
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                res = await connection.fetch(q, int(L1_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL3(BaseHandler):
    @userLevel7
    async def get(self):
        L2_id = self.get_argument('L2_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=$1 AND level=3;"
                res = await connection.fetch(q, int(L2_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL4(BaseHandler):
    @userLevel7
    async def get(self):
        L3_id = self.get_argument('L3_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=$1 AND level=4;"
                res = await connection.fetch(q, int(L3_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL5(BaseHandler):
    @userLevel7
    async def get(self):
        '''
        For the bot made by Vaibhav, there is a dependency to access ID independant of origin source.
        So exclusively when the bot is running on our domain & has the access_code, it will be allowed the ID of all sources.
        '''
        L4_id = self.get_argument('L4_id')
        access_code = self.get_argument('access_code', None)
        ehp = str(self.eg_hosttable_prefix)
        exclusive_access = False
        if ehp == os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID') and access_code == '57f84228617':
            exclusive_access = True
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ET.ID, ET.test_name, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID WHERE ET.section_id=$1;"
                res = await connection.fetch(q, int(L4_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['test_name']) for x in res if (x['origin_source'] == ehp or exclusive_access)]
        self.write(escape.json_encode(data))


class UpdateAjaxL5_Section(BaseHandler):
    @userLevel7
    async def get(self):
        L5_id = self.get_argument('L5_id')
        access_code = self.get_argument('access_code', None)
        ehp = str(self.eg_hosttable_prefix)
        exclusive_access = False
        if ehp == os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID') and access_code == '57f84228617':
            exclusive_access = True
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ET.qdata, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID WHERE ET.ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateAjaxL5_Section ajax for L5_id: %s" % L5_id)
        if res['origin_source'] == ehp or exclusive_access:
            if res['qdata']:
                qdata = escape.json_decode(res['qdata'])
                sec_id_name_mapping = [(sec['sec_id'], next(iter(sec['sec_name'].values()))) for sec in qdata['sec_details']]
                self.write(escape.json_encode(sec_id_name_mapping))
            else:
                return self.write("<h1>Invalid L5_id: %s</h1>" % L5_id)
        else:
            raise HTTPError(403, "Not authenticated by origin source")


class UpdateAjaxL5_SectionMarks(BaseHandler):
    @userLevel7
    async def get(self):
        L5_id = self.get_argument('L5_id')
        L5_Section = self.get_argument('L5_Section')
        access_code = self.get_argument('access_code', None)
        ehp = str(self.eg_hosttable_prefix)
        exclusive_access = False
        if ehp == os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID') and access_code == '57f84228617':
            exclusive_access = True
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ET.sect_data, ETM.lang_supported, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID WHERE ET.ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateAjaxL5_SectionMarks ajax for L5_id: %s marks" % L5_id)
        if res['origin_source'] == ehp or exclusive_access:
            sect = escape.json_decode(res['sect_data'])[L5_Section]
            lang_supported = decodeLanguageCode(escape.json_decode(res['lang_supported']))
            data = {
                'slug_pos': sect['slug_pos'],
                'slug_neg': sect['slug_neg'],
                'curr_que': sect['q_count']+1,
                'lang_supported': lang_supported
            }
            self.write(data)
        else:
            raise HTTPError(403, "Not authenticated by origin source")

class UpdateAjaxL5_SectionQuestion(BaseHandler):
    @userLevel7
    async def get(self):
        L5_id = self.get_argument('L5_id')
        L5_Section = self.get_argument('L5_Section')
        access_code = self.get_argument('access_code', None)
        ehp = str(self.eg_hosttable_prefix)
        exclusive_access = False
        if ehp == os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID') and access_code == '57f84228617':
            exclusive_access = True
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ET.qdata, ETM.origin_source FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID WHERE ET.ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page ajax for question count dropdown in L5_Section: %s" % L5_Section)
        if res['origin_source'] == ehp or exclusive_access:
            qdata = escape.json_decode(res['qdata'])
            data = None
            for section in qdata['sec_details']:
                if section['sec_id'] == L5_Section:
                    data = [(que['qid'], idx+1) for idx, que in enumerate(section['sec_questions'])]
                    break
            self.write(escape.json_encode(data))
        else:
            raise HTTPError(403, "Not authenticated by origin source")

class UpdateAjaxTestMeta(BaseHandler):
    @userLevel7
    async def get(self):
        L5_id = self.get_argument('L5_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT test_free, pass_applicable, visible FROM eg_test_meta WHERE ID=$1;"
                res = await connection.fetchrow(q, int(L5_id))
                self.settings['log'].info(" ## DB_CALL: Admin page test meta edit for L5_id: %s" % L5_id)
        data = {'test_free': res['test_free'], 'pass_applicable': res['pass_applicable'], 'visible': res['visible']}
        self.write(data)


class UpdateAjaxPackages(BaseHandler):
    @userLevel7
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
    @userLevel7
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


class updateAjaxTaxonomyReorder(BaseHandler):
    @userLevel6
    async def get(self):
        res = None
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if self.get_argument('L0_id', None) is not None:
                    q = "SELECT ID, exam_name AS name, popularity FROM eg_exams WHERE parent_id=$1 AND level=1 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L0_id')))
                elif self.get_argument('L1_id', None) is not None:
                    q = "SELECT ID, exam_name AS name, popularity FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L1_id')))
                elif self.get_argument('L2_id', None) is not None:
                    q = "SELECT ID, section_name AS name, popularity FROM eg_sections WHERE exam_id=$1 AND level=3 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L2_id')))
                elif self.get_argument('L3_id', None) is not None:
                    q = "SELECT ID, section_name AS name, popularity FROM eg_sections WHERE parent_id=$1 AND level=4 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L3_id')))
                elif self.get_argument('L4_id', None) is not None:
                    q = '''
                    SELECT
                        ET.ID, ET.test_name AS name, ETM.popularity
                    FROM
                        eg_tests AS ET
                    INNER JOIN
                        eg_test_meta AS ETM
                    ON
                        ET.ID = ETM.ID
                    WHERE
                        ET.section_id=$1
                    ORDER BY ETM.popularity;
                    '''
                    res = await connection.fetch(q, int(self.get_argument('L4_id')))

        base = '''
        <table border="1" width="1000" align="center">
            <tr>
                <th style="text-align: center;">ID</th>
                <th style="text-align: center;">Name</th>
                <th style="text-align: center;">Popularity</th>
            </tr>
            %s
        <input type="text" name="ids" value="%s" hidden>
        </table>
        '''
        temp = ""
        for row in res:
            temp += '<tr><td>{0}</td><td>{1}</td><td><input type="number" name="{0}" value={2} min="-500" max="1000" step="1" required></span></td></tr>'.format(
                row['id'], row['name'], row['popularity']
            )
        ids = urlsafe_b64encode(escape.json_encode([r['id'] for r in res]).encode()).decode()
        base = base % (temp, ids)
        self.write(base)


class updateAjaxUserInfo(BaseHandler):
    @userLevel6
    async def get(self):
        uid = self.get_argument('uid')
        if not uid.isdigit():
            return "<h1>Invalid Value</h1>"
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_users WHERE ID=$1;"
                res = await connection.fetchrow(q, int(uid))
        data = '''
        <table border="1" width="400" align="center">
            <tr><td>Name</td><td>%s</td></tr>
            <tr><td>Email</td><td>%s</td></tr>
            <tr><td>Phone</td><td>%s</td></tr>
        </table>
        <br>
        ''' % (res['user_name'], res['user_email'], res['user_phone'])
        self.write(data)