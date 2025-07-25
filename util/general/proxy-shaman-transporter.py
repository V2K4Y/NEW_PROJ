import os, shutil, re

SHAMAN_PROJECT_PATH = "../.."
PROXY_SHAMAN_PROJECT_PATH = "/home/shahfahad/Downloads/work/proxy-shaman-xseedclasses"
CURR_CLIENT_IDENTIFIER = "cdi_xseedclasses"


RDATA_MAPPINGS = {
    'Exam Sarathi': "{{ r_data['name_brand'] }}",
    'Happy Learning': "{{ r_data['name_brand'] }}",
    'I Prep': "{{ r_data['name_brand'] }}",
    'XSEED CLASSES': "{{ r_data['name_brand'] }}",
    # ------------------------------------------------
    # L1 page relevant keys (When page is opened for L1 page URL: /ecatalog/59/bank-po-clerical)
    '521': "{{ data['L0_id'] }}",
    'Banking': "{{ data['L0_name'] }}",
    '/exams/banking': "/exams/{{ data['L0_url'] }}",
    '59': "{{ data['L1_id'] }}",
    'Bank PO/Clerical': "{{ data['L1_name'] }}",
    'https://xseedclasses.in': "{{ r_data['fqdn'] }}",
    # ------------------------------------------------
    'info@examsarathi.in': "{{ r_data['contact_email'] }}",
    'support@happylearning.in': "{{ r_data['contact_email'] }}",
    'com.app.testseries.examsarathi': "{{ r_data['android_main_app_url'] }}",
    'com.app.testseries.xseedclasses': "{{ r_data['android_main_app_url'] }}",
    '1719183202280048': "{{ r_data['seo_facebook_pixel_id'] }}",
    'G-7FC5R4TRB5': "{{ r_data['seo_google_analytics_id'] }}",
    'GTM-WKSF7GCV': "{{ r_data['seo_gtm_code'] }}",
}

BASIC_HTML_FILES_PATHS = {
    'base': "%s/template/base.template" % SHAMAN_PROJECT_PATH,
    'base_m': "%s/template/mobile/base.template" % SHAMAN_PROJECT_PATH,
    'login': 'template/%s/login.html' % CURR_CLIENT_IDENTIFIER,
    'login_m': 'template/%s/mobile/login.html' % CURR_CLIENT_IDENTIFIER,
    'homepage': 'template/%s/homepage_new.html' % CURR_CLIENT_IDENTIFIER,
    'homepage_m': 'template/%s/mobile/homepage_new.html' % CURR_CLIENT_IDENTIFIER,
    'l0_page': 'template/%s/ecatalog_L0Single.html' % CURR_CLIENT_IDENTIFIER,
    'l1_page': 'template/%s/ecatalog_L1Single.html' % CURR_CLIENT_IDENTIFIER,
    'l1_page_m': 'template/%s/mobile/ecatalog_L1Single.html' % CURR_CLIENT_IDENTIFIER,
    'l2_page': 'template/%s/ecatalog_L2Single.html' % CURR_CLIENT_IDENTIFIER,
    'l2_page_m': 'template/%s/mobile/ecatalog_L2Single.html' % CURR_CLIENT_IDENTIFIER,
    't_app': 'template/%s/test_application.html' % CURR_CLIENT_IDENTIFIER,
    't_app_m': 'template/%s/mobile/test_application_mobile.html' % CURR_CLIENT_IDENTIFIER,
    't_report': 'template/%s/test_report.html' % CURR_CLIENT_IDENTIFIER,
    't_report_m': 'template/%s/mobile/test_report.html' % CURR_CLIENT_IDENTIFIER,
    'my_profile': 'template/%s/user_profile.html' % CURR_CLIENT_IDENTIFIER,
    'package_details': 'template/%s/package_details.html' % CURR_CLIENT_IDENTIFIER,
    'package_details_m': 'template/%s/mobile/package_details.html' % CURR_CLIENT_IDENTIFIER
}

BASIC_FOLDER_PATHS = [
    'static/%s/css' % CURR_CLIENT_IDENTIFIER, 
    'static/%s/js' % CURR_CLIENT_IDENTIFIER, 
    'static/%s/images' % CURR_CLIENT_IDENTIFIER, 
    'static/%s/fonts' % CURR_CLIENT_IDENTIFIER
]


def copyDirectoryFiles(folders_path=BASIC_FOLDER_PATHS):
    for folder_path in folders_path:
        try:
            client_static_folder_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, folder_path)
            target_folder_path  = client_static_folder_path.replace(PROXY_SHAMAN_PROJECT_PATH, SHAMAN_PROJECT_PATH)
            if os.path.exists(target_folder_path):
                shutil.rmtree(target_folder_path)
            shutil.copytree(client_static_folder_path, target_folder_path)
        except Exception as e:
            print("Folder path issue : %s" % e)


def createParentDirectoryIfNotAvailable(target_file_path):
    if not os.path.exists(os.path.dirname(target_file_path)):
        os.makedirs(os.path.dirname(target_file_path))


def transporter(client_page_file_path, keyword_mappings_undo_tornado_render=dict()):
    try:
        # Read customized HTML
        with open(client_page_file_path, "r", encoding="utf-8") as f:
            html_data = f.read()
    except:
        return

    # Prepare angular expression mappings present in current file, to the escaped form so that it doesn't create issue in tornado rendering in "shaman"
    keyword_mappings_angular = dict()
    occurences = re.finditer(r"{{.*?}}", html_data)
    for _ in occurences:
        keyword_mappings_angular[_.group(0)] = _.group(0).replace("{{", "{{!")

    # Escape angular expression using "keyword_mappings_angular" to tornado safe form
    for key, value in keyword_mappings_angular.items():
        html_data = html_data.replace(key, value)
    # Undo tornado rendered keywords using "keyword_mappings_undo_tornado_render" into form such that rdata can be applied on it by tornado in "shaman"
    # Note: This step should be done only after esacping from "keyword_mappings_angular" has happened otherwise tornado expressions will also get escaped,
    #       because, an un-escaped tornado expression looks same as un-escaped angular expession.
    for key, value in keyword_mappings_undo_tornado_render.items():
        html_data = html_data.replace(key, value)
    # Clean any HTML based comments
    html_data = re.sub(r'<!--[\s\S]*?-->', '', html_data)
    # Dump inside the "shaman" repository
    target_file_path = client_page_file_path.replace(PROXY_SHAMAN_PROJECT_PATH, SHAMAN_PROJECT_PATH)
    createParentDirectoryIfNotAvailable(target_file_path)
    print('>> ', client_page_file_path, '-->', target_file_path)
    with open(target_file_path, "w", encoding="utf-8") as f:
        f.write(html_data)


def transportHomepageWeb():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['homepage'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportHomepageMobile():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['homepage_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportLoginPageWeb():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['login'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportLoginPageMobile():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['login_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportMyprofilePage():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['my_profile'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportL0PageWeb():
    page_data_keywords_mappings = {
        '521': "{{ data['L0_id'] }}",
        'Banking': "{{ data['L0_name'] }}",
    }
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['l0_page'])
    transporter(client_page_file_path, page_data_keywords_mappings) 


def transportL1PageWeb():
    page_data_keywords_mappings = {
        '521': "{{ data['L0_id'] }}",
        '1062': "{{ data['L1_id'] }}",
        'Banking': "{{ data['L0_name'] }}",
        'Bank Specialist Officer (SO)': "{{ data['L1_name'] }}"
    }
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['l1_page'])
    transporter(client_page_file_path, page_data_keywords_mappings) 


def transportL1PageMobile():
    page_data_keywords_mappings = {
        '521': "{{ data['L0_id'] }}",
        '1062': "{{ data['L1_id'] }}",
        'Banking': "{{ data['L0_name'] }}",
        'Bank Specialist Officer (SO)': "{{ data['L1_name'] }}"
    }
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['l1_page_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportL2PageWeb():
    page_data_keywords_mappings = {
        '521': "{{ data['L0_id'] }}",
        'Banking': "{{ data['L0_name'] }}",
        'Bank Specialist Officer (SO)': "{{ data['L1_name'] }}",
        '/ecatalog/1062/bank-specialist-officer-so': "{{ data['L1_url'] }}",
        '/exams/banking/521': "/exams/{{ data['L0_url'] }}/{{ data['L0_id'] }}",
        'IBPS SO HR Officer': "{{ data['L2_name'] }}",
        'IBPS SO HR Officer Mock Tests': "{{ data['seo_l2_name'] }}",
        '/static/json/l2_single_pages/161/903.json': "{{ data['L2Single_desc_path'] }}",
        '/static/json/l2_single_pages/1/903.json': "{{ data['priv_L2Single_desc_path'] }}",
        '903': "{{ data['L2_id'] }}"
    }
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['l2_page'])
    transporter(client_page_file_path, page_data_keywords_mappings) 


def transportL2PageMobile():
    page_data_keywords_mappings = {
        '521': "{{ data['L0_id'] }}",
        'Banking': "{{ data['L0_name'] }}",
        'Bank Specialist Officer (SO)': "{{ data['L1_name'] }}",
        '/ecatalog/1062/bank-specialist-officer-so': "{{ data['L1_url'] }}",
        '/exams/banking/521': "/exams/{{ data['L0_url'] }}/{{ data['L0_id'] }}",
        'IBPS SO HR Officer': "{{ data['L2_name'] }}",
        'IBPS SO HR Officer Mock Tests': "{{ data['seo_l2_name'] }}",
        '/static/json/l2_single_pages/161/903.json': "{{ data['L2Single_desc_path'] }}",
        '/static/json/l2_single_pages/1/903.json': "{{ data['priv_L2Single_desc_path'] }}",
        '903': "{{ data['L2_id'] }}"
    }
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['l2_page_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportTestAppWeb():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['t_app'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportTestAppMobile():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['t_app_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportReportPageWeb():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['t_report'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportReportPageMobile():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['t_report_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportPackageDetailsPage():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['package_details'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def transportPackageDetailsPageMobile():
    page_data_keywords_mappings = {}
    page_data_keywords_mappings.update(RDATA_MAPPINGS)
    client_page_file_path = "%s/%s" % (PROXY_SHAMAN_PROJECT_PATH, BASIC_HTML_FILES_PATHS['package_details_m'])
    transporter(client_page_file_path, page_data_keywords_mappings)


def main():
    transportHomepageWeb()
    transportHomepageMobile()
    transportMyprofilePage()
    transportL0PageWeb()
    transportL1PageWeb()
    transportL1PageMobile()
    transportL2PageWeb()
    transportL2PageMobile()
    transportTestAppWeb()
    transportTestAppMobile()
    transportReportPageWeb()
    transportReportPageMobile()
    transportPackageDetailsPage()
    transportPackageDetailsPageMobile()
    transportLoginPageWeb()
    transportLoginPageMobile()

    copyDirectoryFiles()


if __name__ == '__main__':
    main()
