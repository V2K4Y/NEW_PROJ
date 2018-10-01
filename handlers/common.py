from .base import BaseHandler
import tornado.ioloop
from tornado.web import authenticated


##############################################
# Login / Signup / Logout

class Login(BaseHandler):
    def get(self):
        if self.isMobile():
            self.render("mobile/login.html")
        else:
            self.render("login.html")

class Signup(BaseHandler):
    def get(self):
        if self.isMobile():
            self.render("mobile/signup.html")
        else:
            self.render("signup.html")

class Logout(BaseHandler):
    @authenticated
    async def get(self):
        await self.logout_current_user()
        self.redirect("/")

##############################################
# Navigation from landing to e-catalog

class HomePage(BaseHandler):
    def get(self):
        if self.isMobile():
            return self.render('mobile/homepage.html')
        else:
            return self.render('homepage.html')

class ECatalog_L1Single(BaseHandler):
    async def get(self, L1_id):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT parent_id, exam_name FROM eg_exams WHERE ID=$1"
                res = await connection.fetchrow(q, int(L1_id))
                self.settings['log'].info(" ## DB_CALL: Getting exam name for L1_id: %s" % L1_id)
        if self.isMobile():
            self.render('mobile/ecatalog_L1Single.html', title=res['exam_name'], pid=res['parent_id'])
        else:
            self.render('ecatalog_L1Single.html', title=res['exam_name'], pid=res['parent_id'])

class ECatalog_L2Single(BaseHandler):
    def get(self, ename):
        if self.isMobile():
            self.render('mobile/ecatalog_L2Single.html', title=ename.title())
        else:
            self.render('ecatalog_L2Single.html', title=ename.title())

##############################################
# Test Application

class TestApp(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render('mobile/test_application_mobile.html')
        else:
            self.render('test_application.html')


##############################################
# Submitted Tests & Reports

class EditProfile(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render("mobile/edit_profile.html")
        else:
            self.render("edit_profile.html")


class MyTests(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render("mobile/my_tests.html")
        else:
            self.render("my_tests.html")


class MyReport(BaseHandler):
    @authenticated
    def get(self):
        if self.isMobile():
            self.render("mobile/test_report.html")
        else:
            self.render("test_report.html")


##############################################
# Buy exam package

class PackageDetails(BaseHandler):
    @authenticated
    def get(self, pack_id):
        if self.isMobile():
            self.render("mobile/package_details.html")
        else:
            self.render("package_details.html")

##############################################