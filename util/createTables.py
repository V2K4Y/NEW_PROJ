import sys
from os import getenv

create_database = '''
CREATE USER "edugorilla_user" WITH PASSWORD '1234';
##
CREATE DATABASE edugorilla_db
    WITH ENCODING='UTF8'
    OWNER='edugorilla_user'
    CONNECTION LIMIT=-1;
'''

################################################################################################################
# For basic taxonomy & global content

'''
• seo_page_title
    HTML page title being set for optimization by SEO team.
    Otherwise for normal clients we will be using the "exam_name" itself

• seo_exam_name
    Exam name appearing inside the page. This is also kept coinfigurable by SEO team for optimization.

• popularity
    This stores the global popularity value of the exam.
    So whenever any whitelabel clients imports exams, they will get a copy of this value in their local table so that they will always have the freedom to re-arrange later.
    However if a priviledged client updates value in their local table, it will be reflected in this column as well. Hence new clients will get updated order values in future.
• image_url
    This stores the image URL for the exams.
• duplicate_current_affairs
    This stores status of duplicate current affairs(NULL: not to duplicate current affairs, TRUE: Duplicate current affairs for this L2 exam)
• current_affairs_marking
    This stores postive and negative marks for the current affairs like "{pos_marks: 1, neg_marks: 0.5}". This column is related with duplicate_current_affairs column.
• show_article_individually
    This stores the boolean value if TRUE then single page articles will in show individually and if null then Articles will show in slide

• extra_exam_data
    This stores extra data of exams which includes exam rating and number of selected students.
    {
        "selected_students": "",
        "exam_rating": ""
    }
• faq_data
    This stores FAQ data of exams which includes faq_question_string and faq_answer_string.
    {
        [<Question String>, <Answer String>]
    }
'''
eg_exams = '''
CREATE TABLE eg_exams (
    ID SERIAL NOT NULL,
    exam_name VARCHAR(255) NOT NULL,
    seo_page_title VARCHAR(255),
    seo_exam_name VARCHAR(255),
    level NUMERIC(1) NOT NULL,
    parent_id INTEGER,
    popularity INTEGER NOT NULL DEFAULT 0,
    image_url VARCHAR(255) DEFAULT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    duplicate_current_affairs BOOLEAN DEFAULT NULL,
    current_affairs_marking VARCHAR(255) DEFAULT NULL,
    show_article_individually BOOLEAN NOT NULL DEFAULT FALSE,
    extra_exam_data TEXT,
    faq_data TEXT,
    PRIMARY KEY (ID),
    FOREIGN KEY (parent_id) REFERENCES eg_exams(ID)
);
'''

'''
• popularity
    This stores the global popularity value of the section.
    So whenever any whitelabel clients imports section, they will get a copy of this value in their local table so that they will always have the freedom to re-arrange later.
    However if a priviledged client updates value in their local table, it will be reflected in this column as well. Hence new clients will get updated order values in future.

• more_tests_coming
    This flag indicates to show whether the L2 single page should show more tests coming or not
    It gets configured through admin panel.

• user_id
    It stores user id of person creating the L3 or L4.
    We can't add foreign key constraints because it's a global table and any wl client can create L3 or L4.
    To find the user who has created that L3 or L4, you have to use origin_wl_id & user_id both.
'''
eg_sections = '''
CREATE TABLE eg_sections (
    ID SERIAL NOT NULL,
    section_name VARCHAR(255) NOT NULL,
    parent_id INTEGER,
    exam_id INTEGER NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    level NUMERIC(1) NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    more_tests_coming BOOLEAN NOT NULL DEFAULT TRUE,
    user_id INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (parent_id) REFERENCES eg_sections(ID),
    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID)
);
'''

'''
The idea of the column name in "eg_tests"
    • qdata
        It store the data of the questions. 
        e.g.:
        {
            "sec_details": [
                {
                    "sec_id": <section id in string format>, 
                    "sec_questions": [
                        {
                            "qid": <question id in string format>,
                            "max_marks": <positive marks in float>,
                            "neg_marks": <negative marks in float>,
                            "pid": <passage id in string format>,                   # This key is optional if passage is available in the question this key will be created in this node.
                            "qd_id": <question difficulty id in string format>,
                            "que": {
                                "<lang_code>": {
                                    "q_string": <question string>,
                                    "q_option": <option strings in list>
                                }
                            },
                            "qtmpl": <question template in string format>,
                            "order_sign": <order sign in list format>,
                        }
                    ],
                    "mx_que_attempt": <total allowed questiion>,                    # This key is optional if optional_que_in_sec is available in the qdata then this key will be created in this node.
                    "passages": {                                                   # This key will be available if "pid" key is available in any question node
                        <passage_id>: {
                            <lang_code>: <passage string in that language>
                        }
                    }
                    "shuffling": <store boolean value>,                             # If this key will be true then content will be shuffled in test application
                    "sec_name": {
                        <lang_code>: <section name in that language>
                    },
                    "non_comp": <store boolean value>                                # If true then section will not compulsary, this key will be added if "mn_non_comp" and "mx_non_comp" keys will be available
                    "sec_time": <store the time in seconds in string format>         # This key will be added if "sec_timing" is true
                }
            ],
            "test_id": <test id is string format>,
            "disable_partial_marking": <store boolean value>,                       # Disable partial marking for the test. Marks will be rewarded only if the entire answer is correct, with no marks for partially correct answers.
            "sec_timing": <store boolean value>,                                    # Enable fixed timing for each of the test sections. Student will not be able to change section before the allotted duration is over for that section.
            "optional_sec": <store boolean value>,                                  # If this key will be true then in the test have the optional section.
            "mn_non_comp": <minimum non compulsory section>                         # Minimum number of optional sections that student has to attempt. If you have 4 optional sections, and you set this value as 2, then excluding "compulsory" sections student has to attempt minimum 2 out 4 optional sections.
            "mx_non_comp": <non compulsory section>>                                # Maximum number of optional sections that student can attempt. If you have 4 optional sections, and you set this value as 2, then excluding "compulsory" sections student can attempt maximum 2 out 4 optional sections.
            "optional_que_in_sec": <store boolean value>                            # Enable optional questions in section feature for the test. You will be able to add section with optional questions in it, and student can choose among the optional questions(s) they want to attempt in particular section.
            "test_time": <store the time in seconds in string format>,
            "test_name": <test name in string format>
        }

    • answer
        It store the solution and right option list data. 
        e.g.:
        {
            <section id in string format>: {
                <question id in string format>: {
                    <lang_code>: [
                        <right option in list>,
                        <Explanation String>,
                        {'sh_exp' : <Short Explanation String>}
                    ]
                }
            }
        }

        NOTE : If ever the structure of answer column is changed also reflect those changes in "dumpTestInsightData" of "handlers\services\dump_book_test_data_json.py"
        where insight data is appended in the inner list for every question.

    • sol_passage
        It store the explanation passage of the test if any. 
        e.g.:
        {
            "<section_index>": {
                "<spid>": {
                    "<lang_code>": "<solution_passage_string>",
                    "<lang_code>": "<solution_passage_string>"
                }
            }
        }

    • sect_data
        It store the data of each section. 
        e.g.:
        {
            section id: {
                'q_count': <total question in section>,
                'mx_que_attempt': <total allowed questiions in section>,            # This key is optional if optional_que_in_sec is available in the qdata then this key will be created in this section node.
                'max_marks': <positive marks>,
                'slug_pos': <+ve marks in list>,
                'dist_pos': [
                    [
                        <start question index>,
                        <end question index>,
                        <+ve marks>
                    ]
                ],
                'slug_neg':  <-ve marks in list>,
                'dist_neg': [
                    [
                        <start question index>,
                        <end question index>,
                        <-ve marks>
                    ]
                ],
            }
        }

Note: The value of below mentioned columns will be updated from the script (util/auto_update/autoUpdateSectData.py).
  1. sect_data
'''
eg_tests = '''
CREATE TABLE eg_tests (
    ID SERIAL NOT NULL,
    test_name VARCHAR(255) NOT NULL,
    qdata TEXT NOT NULL,
    answer TEXT NOT NULL,
    sol_passage TEXT,
    sect_data TEXT NOT NULL,
    duration VARCHAR(10) NOT NULL,
    section_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (section_id) REFERENCES eg_sections(ID)
);
'''

'''
To store meta data of tests
    • lang_supported
        Holds the ids of languages that the current test is available in
    • test_free
        Whether the test is free to give irrepective of the packages bought
    • origin_source
        Keeps a track of original source where the test was imported by Vaibhav's tool.
        Hence its primarily meant for EduGorilla use only and doesn't decides the fate of visibility of test.
        For normal tests created via WL Admin dashboard, it stores user id of person creating the test.
    • origin_wl_id
        The whitelabel client id who owns it. This decides the visibility of a test in a domain.
        Only tests that are owned by whitelabel priviledged client id & current domain's id will be shown.
    • visibility
        This column decides the visibility of the tests. Tests can be in the below levels of visibility:
            1. Published        : Not displayed to user
                                  visibility - 9
            2. In Review        : Test just uploaded and is under review. It will not be displayed to user.
                                  visibility - 7
            3. Under Creation   : User adding or updating the question. It will not be displayed to user.
                                  visibility - 6
            4. Archieve         : Test just kept for historical purpose
                                  visibility - 5
            5. Imported         : Imported from other source(Testbook, Examsnet, Oliveboard, Adda247, Sanfoundry)
                                  visibility - 4
        Main intention behind this is to keep the test invisible, as content team is adding questions.
        Only after the test is totally created, it should be visible to users.
        Tests which are not visible, and owned by the current domain's id, it will appear in "wl_admin" inside "Publish Pending"
    • custom_features
        This column stores the additional features in json format.
        Ex: {'show_calculator': true}
    • has_passage
        if the qdata holds passage in any section then it should be true
    • qc_completed
        Store percentage of completed qc of questions in a test
    • qc_pass_count
        Store count of completed qc pass in a test
    • qc_review_completed
        Store percentage of completed qc review pass of questions in a test
    • qc_review_pass_count
        Store count of completed qc review pass in a test
    • qp_percent
        Store percentage of completed question pass in a test
    • qp_count
        Store count of completed question pass in a test
    • qc_review_fail_count
        Store count of completed qc review failed of questions in a test
    • test_qc_pass
        if the qc passed in L5 level then it will be true.
    • last_date_marks_updated
        Store the last date when marks for all questions of a test were updated
    • total_question_count
        Store the total no. of questions in a test
    • topic_wise_test
        if the test is create by question topic then it should be true
    • has_sol_passage
        if the answer explanation holds passage in any section then it should be true

Note: The value of below mentioned columns will be updated from the script (util/auto_update/autoUpdateAllQcCompletedInEgTestMetaTable.py).
      1. qp_percent
      2. qp_count
      3. qc_completed
      4. qc_pass_count
      4. qc_review_completed
      6. qc_review_pass_count
      7. qc_review_fail_count
'''
eg_test_meta = '''
CREATE TABLE eg_test_meta (
    ID INTEGER NOT NULL,
    lang_supported VARCHAR(45) NOT NULL,
    test_submitted_count INTEGER NOT NULL DEFAULT 0,
    test_free BOOLEAN NOT NULL DEFAULT FALSE,
    visibility NUMERIC(1) NOT NULL DEFAULT 7,
    origin_source VARCHAR(8),
    origin_wl_id INTEGER NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    last_updated TIMESTAMP WITH TIME ZONE,
    custom_features JSON,
    has_passage BOOLEAN NOT NULL DEFAULT FALSE,
    has_sol_passage BOOLEAN NOT NULL DEFAULT FALSE,
    qp_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
    qp_count NUMERIC(4) NOT NULL DEFAULT 0,
    last_date_qp_activity TIMESTAMP WITH TIME ZONE,
    qc_completed NUMERIC(3, 2) NOT NULL DEFAULT 0,
    qc_pass_count NUMERIC(4) NOT NULL DEFAULT 0,
    last_date_qc_pass_activity TIMESTAMP WITH TIME ZONE,
    qc_review_completed NUMERIC(3, 2) NOT NULL DEFAULT 0,
    qc_review_pass_count NUMERIC(4) NOT NULL DEFAULT 0,
    last_date_qc_review_pass_activity TIMESTAMP WITH TIME ZONE,
    qc_review_fail_count NUMERIC(4) NOT NULL DEFAULT 0,
    last_date_qc_review_fail_activity TIMESTAMP WITH TIME ZONE,
    test_qc_pass BOOLEAN NOT NULL DEFAULT FALSE,
    last_date_marks_updated TIMESTAMP WITH TIME ZONE,
    total_question_count INTEGER DEFAULT NULL,
    topic_wise_test BOOLEAN,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_tests(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
CREATE INDEX ON eg_test_meta(origin_wl_id);
CREATE INDEX ON eg_test_meta(visibility);
'''


'''
    • user_id                     : Store the id of that user who create the blueprint.
    • l3_id                       : Store the L3 id
    • blueprint_name              : Store the Blueprint name
    • section_configuration       : Store the configuration of topic wise test's sections
                                    e.g.
                                    {
                                        "<section_index>": {
                                                "topic_tags": [
                                                    {
                                                        "tag_id": <int>,            #This id is the primary key of eg_global_question_tags table
                                                        "qtmpl_list": <list>,     # code of all selected q_tmpl
                                                        "total_options_allowed": <int>,
                                                        "difficulty_level": <int>,  # code of all selected qd_id
                                                        "total_questions_added": <int>,
                                                        "pos_marks": <float>,
                                                        "neg_marks": <float>,
                                                        "non_compulsory": <boolean>
                                                    }
                                                ],
                                                "selected_l2_id": [l2_ids],
                                                "selected_l3_id": [l3_ids],
                                                "selected_l4_id": [l4_ids],
                                                "sect_name": {
                                                    <str_lang_code>: <str>        # key is lang_code and value is section name
                                                },
                                                "pos_marks_list": <list>,     # store all +ve marks
                                                "neg_marks_list": <list>,     # store all -ve marks
                                                "sec_qtmpl_list": <list>,
                                                "total_option": <int>,
                                                "sec_time":  <int>,            # sec_time in second
                                                "mx_que_attempt":  <int>       # This key is optional if the value of optional_que_in_sec_enabled column is true then this key will be created in this section node.
                                            },
                                    }
    • sec_timing_enabled          : Store the boolean value that section time will enable or not in any test that will be created by blueprint
    • optional_sec_enabled        : Store the boolean value that optional section will be available or not in any test
    • optional_que_in_sec_enabled : Store the boolean value that optional question in section will be available or not in any test
    • min_max_non_comp            : Store the total minimum and maximum non compulsory section in JSON format
                                    e.g.
                                    {
                                        "mn_non_comp": <int>,
                                        "mx_non_comp": <int>
                                    }
    • duration                    : Store the duration of the test
    • lang_supported              : Store the ids of languages that the current blueprint is support
    • auto_created                : Store the boolean value if value is true the blueprint is created by tibbet feature otherwise created by blue print feature.

'''
eg_topic_wise_test_configuration_blue_print = '''
CREATE TABLE eg_topic_wise_test_configuration_blue_print (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    l3_id INTEGER NOT NULL,
    blueprint_name VARCHAR(255) NOT NULL,
    section_configuration TEXT NOT NULL,
    sec_timing_enabled BOOLEAN,
    optional_sec_enabled BOOLEAN,
    optional_que_in_sec_enabled BOOLEAN,
    min_max_non_comp TEXT,
    duration INTEGER NOT NULL,
    lang_supported VARCHAR(255) NOT NULL,
    auto_created BOOLEAN,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (l3_id) REFERENCES eg_sections(ID)
);
'''


'''
To store the data for eg_l2_exam_article_data
    • l2_id
        ID of Level 2 exams
    • seo_post_title
        HTML page title which is used for optimization by SEO team and to show article header on the top most of exam article page
    • post_title
        Title of the article related to the l2 exam. It is used at the heading of the article in article page
    • post_sidebar_title
        Sub-title of the article related to the l2 exam.
    • post_body
        Content of the article of related l2 exam.
    • post_url_slug
        URL where user will redirected after click for article.
    • last_update
        Last update date of the article.
    • date_created
        Creation date of the article.
    • popularity
        This is local popularity column whose initial value will be inherited from "eg_exams".
        Its used to sort the order of exams and the idea is similar to that of a rank.
        Lower the value higher will be the position of exam
    • visibility
        This column decides the visibility of the articles. Tests can be in the below levels of visibility:
            1. Published    : Not displayed to user
                              visibility - 9
            2. In Review    : Article just uploaded and is under review. It will not be displayed to user.
                              visibility - 7
            3. Archieve     : Article just kept for historical purpose
                              visibility - 5
            3. Delete       : Article just kept for historical purpose. If we set visibility as delete then article is not showing in UI.
                              visibility - 3
    • meta_tags_data
        meta data related to the l2 exam
'''
eg_l2_exam_article_data = '''
CREATE TABLE eg_l2_exam_article_data (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    seo_post_title VARCHAR(255) NOT NULL,
    post_title VARCHAR(255) NOT NULL,
    post_sidebar_title VARCHAR(255) NOT NULL,
    post_body TEXT NOT NULL,
    post_url_slug VARCHAR(255) UNIQUE NOT NULL,
    last_update TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    visibility NUMERIC(1) NOT NULL,
    popularity INTEGER NOT NULL,
    meta_tags_data TEXT NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID),
    UNIQUE(l2_id, post_title)
);
'''

################################################################################################################

################################################################################################################
'''
For local client subscriptions

• popularity
    This is local popularity column whose initial value will be inherited from "eg_exams".
    Its used to sort the order of exams and the idea is similar to that of a rank.
    Lower the value higher will be the position of exam
• image_url
    This stores the image URL for the exams.
    this image url will be used by the clients if image url is not present then image url will be taken from the global table means eg_exams
• exam_name
    This stores the exams name.
    this exam name will be used by the clients if exam name is not present thenwill be taken from the global table means eg_exams
• meta_tag_data
    The meta_tag_data is utilized in the exam pages for improving SEO for clients.
    DS = {
        html_meta_string : <Stores the meta tag data HTML in string format>,
        seo_title: <Stores the seo title string>
    }
'''

eg_exam_subscription = '''
CREATE TABLE eg_%s_exam_subscription (
    ID INTEGER UNIQUE NOT NULL,
    level NUMERIC(1) NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    exam_name VARCHAR(255) DEFAULT NULL,
    image_url VARCHAR(255) DEFAULT NULL,
    meta_tag_data TEXT,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_exams(ID)
);

CREATE INDEX ON eg_%s_exam_subscription(ID);
'''

'''
    • ID            :   Store the section id.
    • popularity    :   This is local popularity column whose initial value will be inherited from "eg_sections".
                        Its used to sort the order of exams and the idea is similar to that of a rank.
                        Lower the value higher will be the position of exam.
    • section_name  :   Stores the section name.
                        This section name will be used by the clients if section name is not present then will be taken from the global table means eg_sections
'''
eg_section_subscription = '''
CREATE TABLE eg_%s_section_subscription (
    ID INTEGER UNIQUE NOT NULL,
    level NUMERIC(1) NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    section_name VARCHAR(255) DEFAULT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_sections(ID)
);

CREATE INDEX ON eg_%s_section_subscription(ID);
'''

'''
    • ID            :   Store the ID which is primary key in eg_tests table.
    • test_name     :   Stores the test name.
                        This test name will be used by the clients if test name is not present then will be taken from the global table means eg_tests
'''
eg_test_subscription = '''
CREATE TABLE eg_%s_test_subscription (
    ID INTEGER UNIQUE NOT NULL,
    test_name VARCHAR(255) DEFAULT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_tests(ID)
);

CREATE INDEX ON eg_%s_test_subscription(ID);
'''

################################################################################################################
# Tables for classroom assistance program
'''
    • is_open : 
        1. True: Indicates that the user group is independent and accessible without any restrictions (Open to All).
        2. False: Indicates that the user group contains all signed-up users.
        3. NULL: Indicates that the user group is restricted to a specific classroom.
'''
# User group table
eg_user_groups = '''
CREATE TABLE eg_%s_user_groups (
    ID SERIAL NOT NULL,
    name VARCHAR(255) NOT NULL,
    is_open BOOLEAN,
    description TEXT NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE(is_open)
);
'''

# Holds mapping between "user groups" & "user"
eg_group_user_map = '''
CREATE TABLE eg_%s_group_user_map (
    ID SERIAL NOT NULL,
    user_group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (user_group_id) REFERENCES eg_%s_user_groups,
    FOREIGN KEY (user_id) REFERENCES eg_%s_users,
    UNIQUE(user_group_id, user_id)
);
'''

# Test schedules table
eg_test_schedules = '''
CREATE TABLE eg_%s_test_schedules (
    ID SERIAL NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    sch_start TIMESTAMP WITH TIME ZONE NOT NULL,
    sch_end TIMESTAMP WITH TIME ZONE NOT NULL,
    user_group_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_group_id) REFERENCES eg_%s_user_groups
);
'''

# Holds mapping between "Test Schedules" & "L5"
eg_test_schedule_l5_map = '''
CREATE TABLE eg_%s_test_schedule_l5_map (
    ID SERIAL NOT NULL,
    sch_id INTEGER NOT NULL,
    l5_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (sch_id) REFERENCES eg_%s_test_schedules,
    FOREIGN KEY (l5_id) REFERENCES eg_tests,
    UNIQUE(sch_id, l5_id)
);
'''

# Holds open test ids
eg_classroom_assistance_open_test = '''
CREATE TABLE eg_%s_classroom_assistance_open_tests (
    ID INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_tests(ID)
);
'''

############################

# For temporary token generated during signups
'''
    • custom_usermeta
        Used to store DS of custom user data such as coaching name, DOB, father's name, school name, collage name, etc

    • phone_country_code
        Here we are not adding phone_country_code column, because this column is for only International clients.
        This column will be added at the time of enabling International currency
'''

eg_signup_temp_session = '''
CREATE TABLE eg_%s_signup_temp_session (
    ID SERIAL NOT NULL,
    token VARCHAR(255) NOT NULL,
    otp NUMERIC(6) NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    user_pass VARCHAR(255) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    user_phone VARCHAR(13),
    xda_device_id INTEGER NOT NULL,
    android_app_package_version_id INTEGER,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    custom_usermeta TEXT,
    PRIMARY KEY (ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID)
);
'''

'''
For user-management
   • access_level
        Helps to decide the access rights associated with user
       • Level 9: Normal user
       • Level 7: Ops team normal user. Basic WL Admin access for Inserting, Editing Questions
       • Level 6: Ops team head user. Basic + Advanced usage like L3, L4 creation
       • Level 4: Admin with all access to WL Admin like Payments, etc.

   • phone_verified
        Helps to distinguish whether phone number was verified via OTP, or other method

   • signup_l2_intent
        Primary L2 exam for which the user signed up.
        We need this because a user's intended exam cannot always be figured out directly from source of signup,
        when the user signs up from Website, Main App. Hence we need a metric in which we can do analysis based on
        exam given. This column gets updatd by the utility: ""

    • phone_country_code
        Here we are not adding phone_country_code column, because this column is for only International clients.
        This column will be added at the time of enabling International currency
'''
eg_users = '''
CREATE TABLE eg_%s_users (
    ID SERIAL NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    user_pass VARCHAR(255) NOT NULL,
    user_email VARCHAR(255) UNIQUE NOT NULL,
    user_phone VARCHAR(13) UNIQUE,
    xda_device_id INTEGER NOT NULL,
    android_app_package_version_id INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    access_level NUMERIC(2) NOT NULL DEFAULT 9,
    signup_l2_intent INTEGER,
    phone_verified BOOLEAN DEFAULT FALSE NOT NULL,
    ip_address INET,
    PRIMARY KEY (ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID),
    FOREIGN KEY (signup_l2_intent) REFERENCES eg_exams(ID)
);
'''

'''
Currently defined meta_keys
    • city
    • state
    • qualification                  - Highest Qualification (mandatory for client: 189)
    • coi                            - Ids of L2s which user choose
    • profile_pic                    
    • coaching_name                  - (mandatory for client: 189, 479)
    • school_college_name            - (mandatory for client: 189, 558)
    • course_enrolled_for            - (mandatory for client: 189)
    • dob                            - (mandatory for client: 479)
    • class_name                     - (mandatory for client: 479)
    • father_name                    - (mandatory for client: 479)
    • whatsapp_no                    - (Optinal)
    • vle_id                         - Save for eDwaar (Optinal)
    • job_profile                    - (mandatory for client: 28)
    • emp_type                       - (mandatory for client: 28)
    • clg_name                       - College Name (mandatory for client: 28)
    • login_android_device_data      - Login Device Data (Optinal)
    • District                       - District name(mandatory for client: 550)
    • referral_code                  - Referral code of the current user
    • referrer_code                  - Referral code of the user who referred
    • shipping_details               - It holds the user's shipping address history who purchase book.
                                       Structure of shipping_details:
                                       [
                                            {
                                                "city": "",
                                                "name": "",
                                                "pincode": "",
                                                "address": "",
                                                "landmark": "",
                                                "email": "",
                                                "alternate_phone": "",
                                                "phone": "",
                                                "state": ""
                                            }
                                       ]

'''
eg_usermeta = '''
CREATE TABLE eg_%s_usermeta (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    meta_key VARCHAR(255) NOT NULL,
    meta_value TEXT NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID)
);

CREATE INDEX ON eg_%s_usermeta(user_id);
'''

'''
This table stores the firebase token of the user.
Currently we are not supporing the design of saving multiple FCM tokens per user due to feature release deadline constarints
Therefore you will find a UNIQUE constraint on column "user_id"

 • fcm_token :
        In case of 'ios device' fcm_token holds the string like :
            device_token;bundle_id       # String

        The value of fcm_token depends on the 'is_apn' coloumn of table 'eg_fcm_project_id_server_key_mapping'.
        'is_apn' is 'true' in the case of ios device else its 'NULL'.
'''
eg_user_fcm_token_mapping = '''
CREATE TABLE eg_%s_user_fcm_token_mapping (
    ID SERIAL NOT NULL,
    user_id INTEGER UNIQUE NOT NULL,
    fcm_token TEXT NOT NULL,
    fcm_project_id TEXT NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (fcm_project_id) REFERENCES eg_fcm_project_id_server_key_mapping(fcm_project_id)
);
'''


'''
This table stores the mapping of "server_key" associated with the FCM project. These server keys
are used as authorization purposes when making API calls for sending notification to the devices.

• is_apn
    Holds value true if fcm_project_id is related to 'apple' else it holds null.

• server_key:
    The server key holds a JSON structure used for authentication and authorization.
• When is_apn key is available in Firebase Json, it should contain the following keys.
    [ 
        'team_id',                        # team id in string.
        'app_store_connect_api_key_data'  # seceret key encoded in base64 string.
    ]
 
  When is_apn is not available in Firebase Json, the json should contain the following keys:
    [
    'auth_provider_x509_cert_url',  # Auth provider x509 certificate URL in string.
    'auth_uri',                      # Authentication URI in string.
    'universe_domain',               # Firebase universe domain in string.
    'client_email',                  # Client email address in string.
    'project_id',                    # Firebase project ID in string.
    'private_key_id',                # Private key identifier in string.
    'token_uri',                     # Token endpoint URI in string.
    'client_id',                     # Client identifier in string.
    'type',                          # Type of authentication in string.
    'private_key',                   # Private authentication key in string.
    'client_x509_cert_url'           # x509 certificate URL for the client in string.
    ]
'''
eg_fcm_project_id_server_key_mapping = '''
CREATE TABLE eg_fcm_project_id_server_key_mapping (
    fcm_project_id TEXT UNIQUE NOT NULL,
    server_key TEXT NOT NULL,
    is_apn BOOLEAN DEFAULT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (fcm_project_id)
);
'''


'''
This table holds a pool of all the zoom accounts created by us manually. Whenever a request to schedule a
new live class comes we pick out an account from this pool which is not currently conducting a meeting.

    • is_meeting_active
        Primary indicator whether the zoom account has been reserved for a meeting. Its values gets updated based on the logic written
        in the auto-update script "autoFreeZoomAccountsPool.py"

    • zoom_meeting_id_before_autorenew
        Whenever an existing zoom meeting gets auto-renewed for any schedule in table "eg_zoom_scheduled_live_classes", we save the
        details of the old meeting id associated with the zoom account linked in this column. Later it will be used in script "autoFreeZoomAccountsPool",
        to delete this meeting if the value in column "zoom_meeting_id_autorenewed_date" is beyond a threshold.

    • zoom_meeting_id_autorenewed_date
        This column holds the time when the zoom meeting was auto-renewed. This data is important to assist the script "autoFreeZoomAccountsPool.py"
        to free the account so that it can be used for next meeting.

    • zoom_user_id
        This column holds the user id of zoom account as retrieved from the zoom user API.
        It is primarily needed to pass onto the android app for pinning the host video at the center.

    • is_account_paid
        Our accounts pool has paid accunt and free accounts. Depending on the type of subscription of a client, we assign the correct account type to them.
        Also we have deliberately kept this column and didn't rely indirectly on the value of column "max_concurrent_classes" to conclude whether an account is free/paid,
        because there can be paid zoom account which allow only 1 concurrent live class.

    • max_participants
        This holds the maximum participants allowed by the account. Normally free accounts support only 100 members, while some business accounts support 300.

    • available_zoom_cloud_space_in_mb
        This column holds the current cloud space available in the specified zoom account. It is added to select account for cloud recording when starting a live class that has maximum cloud space available.
        We are initializing it as null by default because currently we only need to compare the cloud space available in paid zoom accounts.
    
    • total_zoom_cloud_space_in_mb
        This column holds the total cloud space available in the specified zoom account.
        We are initializing it as null by default because currently we only need to compare the cloud space available in paid zoom accounts.

    • zoom_sdk_client_id
        It is an string which holds the client ID of the Meeting SDK type app for the associated zoom account.
    
    • zoom_sdk_client_secret
        It is an string which holds the client secret of the Meeting SDK type app for the associated zoom account.

    • zoom_s2s_oauth_account_id
        It is an string which holds the account id of the server-to-server OAuth app for the associated zoom account.

    • zoom_s2s_oauth_client_id
        It is an string which holds the client id of the server-to-server OAuth app for the associated zoom account.

    • zoom_s2s_oauth_client_secret
        It is an string which holds the client secret of the server-to-server OAuth app for the associated zoom account.

    • zoom_s2s_oauth_access_token
        It is an string which holds the access token of the server-to-server OAuth app for the associated zoom account.
        Access token used for authentication in zoom API call. It is important to note that the content will expire in an hour, highlighting the need for timely updates.

Note: You will also notice some columns like "account_name" and "date_of_birth" which are currently not being used,
      but have still been included as part of the schema to come handy in situations when actual zoom account gets suspended
      and we might need any information for recovery.
'''
eg_zoom_accounts_pool = '''
CREATE TABLE eg_zoom_accounts_pool (
    ID SERIAL NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_email VARCHAR(255) UNIQUE NOT NULL,
    account_password VARCHAR(255) NOT NULL,
    date_of_birth TIMESTAMP WITH TIME ZONE NOT NULL,
    zoom_user_id TEXT NOT NULL,
    zoom_s2s_oauth_account_id TEXT NOT NULL,
    zoom_s2s_oauth_client_id TEXT NOT NULL,
    zoom_s2s_oauth_client_secret TEXT NOT NULL,
    zoom_s2s_oauth_access_token TEXT NOT NULL,
    zoom_sdk_client_id TEXT NOT NULL,
    zoom_sdk_client_secret TEXT NOT NULL,
    is_account_paid BOOLEAN,
    max_participants INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    is_meeting_active BOOLEAN,
    zoom_meeting_id_before_autorenew TEXT,
    zoom_meeting_id_autorenewed_date TIMESTAMP WITH TIME ZONE,
    available_zoom_cloud_space_in_mb NUMERIC(7, 2),
    total_zoom_cloud_space_in_mb NUMERIC(7, 2),
    PRIMARY KEY (ID)
);
'''


'''
This table holds the data to monitor usage of eg_zoom_accounts_pool.

    • active_zoom_accounts
        This column contains the number of active zoom accounts at the instance of table entry.

    • total_zoom_accounts
        This column contains the total number of zoom accounts at the instance of table entry.

    • date_created
        UTC time at the instance of table entry.
'''
eg_zoom_accounts_pool_usage = '''
CREATE TABLE eg_zoom_accounts_pool_usage (
    ID SERIAL NOT NULL,
    active_zoom_accounts INTEGER NOT NULL,
    total_zoom_accounts INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID)
);
'''


'''
This table stores the details of live class courses.
Column details:
    • course_name                               : Name of the live class course in current L2.
    • description                               : Contains the details related to the couurse in JSON format.
                                                    {
                                                        subjects:   {
                                                                        "subject_id_1": ["English","teacher_name_1"]
                                                                        "subject_id_2": ["Hindi", "teacher_name_1"]
                                                                    }
                                                        about:      "Enroll yourself in our free live classes & attain expertise at subject & chapter levels for Govt. Exams preparations. Attend our free online classes and crack the exam."
                                                    }
    • origin_wl_id                              : Client ID of the domain in which this course was created. All course ownership will be associated with that client.
    • scheduler_user_id                         : User id of the user in domain of "origin_wl_id" who scheduled the Live Class Course.
    • l2_id                                     : L2 id for which this course is relevant. Refres to entry in "eg_exams"
    • lang_code                                 : Language ID that has primarily been used for voice in the course. The definition of the language ID comes from the file "static/json/languages_map.json"
                                                  We have kept it to have "NULL" to not impose any strict contraints on the people adding the course.
    • course_logo_mobile                        : Course logo which is to be shown in mobile.
    • course_logo_desktop                       : Course logo desktop column is not kept madaory because we don't have the web version ready yet. Therefore for the time being we allow NULL values in it.
    • orig_price                                : Store the original price (Maximum Retail Price / MRP).
    • curr_price                                : Store the current price (Net Selling Price / NSP).
    • active                                    : Current status of the course. It should be default active as it is easy for client to show.
    • course_start_date                         : Store the date when course is starting.
    • course_end_date                           : Store the date when course is ending.
    • date_created                              : UTC time when course was created.
    • dropbox_demo_video_file_path              : Dropbox path of demo video.
    • dropbox_demo_video_file_id                : Demo video file dropbox id.
    • demo_video_file_ds                        : Stores the DS of demo video added in a course.
                                                    demo_video_file_ds = [
                                                        'video_title',
                                                        'video_duration',
                                                    ]
    • demo_video_thumbnail_preview_url          : Demo video thumbnail preview url.
    • demo_video_thumbnail_ds                   : Stores the DS of thumbnail of demo video added in a course. Adding file id and path in ds which not to be shared in API and to avoid creating more columns.
                                                    demo_video_thumbnail_ds = [
                                                        'dropbox_thumbnail_file_id',
                                                        'dropbox_demo_video_thumbnail_file_path'
                                                    ]
'''
eg_live_class_courses = '''
CREATE TABLE eg_live_class_courses (
    ID SERIAL NOT NULL,
    course_name TEXT NOT NULL,
    description JSON NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    scheduler_user_id INTEGER NOT NULL,
    l2_id INTEGER NOT NULL,
    lang_code INTEGER,
    course_logo_desktop TEXT,
    course_logo_mobile TEXT NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    curr_price NUMERIC(8, 2) NOT NULL,
    active BOOLEAN,
    dropbox_demo_video_file_path TEXT,
    dropbox_demo_video_file_id TEXT,
    demo_video_file_ds TEXT,
    demo_video_thumbnail_preview_url TEXT,
    demo_video_thumbnail_ds TEXT,
    course_start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    course_end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    resolution INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''


'''
This table stores the scheduled live classes for the created batches.
For the purpose of making decisions on global scale, this table has been choosen not be global and keeps a refernce of "origin_wl_id".

Columns details:
    • course_id
        Live class course id added in table 'eg_live_class_courses'.

    • subject_id
        Id of subject added in ds stored in "eg_live_class_courses" as per its column "description".

    • scheduler_user_id
        References the primary key column "ID" in local table "eg_%s_users". Idea of this is to hold internal user id of the person
        who had scheduled the meeting.

    • host_join_time
        This column holds the time when the meeting was joined by host. We consider this event as the actual time when the meeting started.
        This concept also relies on the design that we don't allow the meeting to start until the host hasn't joined the meeting.
        Based on this column value we decide how long the meeting has been going and the time when the cron "autoRenewLiveZoomMeetingIDNearExpiry.py"
        should refersh the meeting id.

    • last_ping_from_host
        Idea of this column is to mark account associated with column "zoom_account_id" as available when we don't receive any pings from the hosts.
        This is an indirect way to assess whether the meeting has ended for situations when the host exits the meeting in a non-conventional way.
        We also went for this design because zoom doesn't have any API in the free plan to allow polling of participants.

    • zoom_account_id
        This holds the reference to the "ID" column in table "eg_zoom_accounts_pool". When the meeting is running it holds a value.
        And when the cron service "autoFreeZoomAccountsPool.py" concludes that the meeting is no longer active then it is made into NULL.

    • zoom_meeting_start_url
        This URL should only be used by the host of the meeting and should not be shared with anyone other than the host of the meeting
        as anyone with this URL will be able to login to the Zoom Client as the host of the meeting.

    • recording_enabled
        When its value is True, then the recording of zoom schedule starts automatically during the session

    • dropbox_recorded_video_path
        The path of the uploaded video inside the Dropbox cloud. Its only available once the user has uploaded the video from the wl_admin.

    • dropbox_recorded_video_id
        Unique dropbox identifier of the file uploaded at "dropbox_recorded_video_path".
        This ID returned by file upload function present in Dropbox Javascript SDK, and the definition of this ID can be found here: https://dropbox.github.io/dropbox-sdk-js/global.html#FilesFileMetadata

    • host_explicitly_ended_meeting
        This hold the boolean value of whether meeting is ended by host or not. If the value null that means the meeting is not ended by the host and if the value is TRUE that means the meeting is ended by the host.

    • is_free
        This holds the status of class. whether it is free of not. Currently only 2 classes are allowed to mark free in per course.

    • multi_quality_data
        This column is used to store video data in multiple qualities for an original uploaded video. It stores this data into an array of arrays.
        Sample DS:-
            [
                [
                    video_quality,
                    "dropbox_file_id",
                    "dropbox_path"
                ],
            ]
    
    • live_stream_id
        This column stores the unique identifier for a live stream on YouTube, which is provided by the host. 
        If the live_stream_id is not empty, it indicates that the class is being conducted through a live stream on YouTube, and the details for a Zoom meeting are not necessary.
    • client_feedback
        The column is used to store live class rating and feedback. It stores the data into dictionary with rating and feedback in string format.
        Sample DS:
            {
                rating: 1 to 5 in interger format,
                feedback: string used to store user feedback
            }
    • study_material          : Stores the data of study material attached to the live class. It stores the array of array.
                                Sample DS:-
                                    [
                                        [
                                            "dropbox_file_id",
                                            "file_name_1",
                                            "dropbox_path"
                                        ],
                                    ]
    • dropbox_file_size :   This column stores the size of the video file uploaded in dropbox in MB. 
    • max_participants_allowed
        This column stores the maximum number of participants allowed in a scheduled live class. Currently, two pool sizes are allowed: 100 and 500 and this column holds
        'NULL' for 100 and same value for other than 100.
    • recording_time_stats : This column stores the recording time statistics of the live class.

    • resolution                : It stores the highest resolution among the uploaded versions of the video and its multi-quality versions 
'''
eg_zoom_scheduled_live_classes = '''
CREATE TABLE eg_zoom_scheduled_live_classes (
    ID SERIAL NOT NULL,
    subject_id VARCHAR(255),
    course_id INTEGER,
    scheduler_user_id INTEGER NOT NULL,
    max_participants_allowed INTEGER,
    host_join_time TIMESTAMP WITH TIME ZONE,
    last_ping_from_host TIMESTAMP WITH TIME ZONE,
    zoom_account_id INTEGER,
    zoom_meeting_id TEXT,
    zoom_meeting_start_url TEXT,
    zoom_meeting_password TEXT,
    zoom_meeting_host_email VARCHAR(255),
    recording_enabled BOOLEAN DEFAULT NULL,
    dropbox_recorded_video_path TEXT,
    dropbox_recorded_video_id TEXT,
    dropbox_video_thumbnail_path TEXT,
    dropbox_video_thumbnail_file_id TEXT,
    dropbox_video_thumbnail_preview_url TEXT,
    lecture_name TEXT NOT NULL,
    meeting_scheduled_date TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    host_explicitly_ended_meeting BOOLEAN,
    is_free BOOLEAN,
    multi_quality_data TEXT,
    live_stream_id TEXT,
    client_feedback TEXT,
    study_material TEXT,
    xda_device_id INTEGER,
    dropbox_file_size NUMERIC(8, 2),
    recording_time_stats TEXT DEFAULT NULL,
    resolution INTEGER,
    PRIMARY KEY(ID),
    FOREIGN KEY(zoom_account_id) REFERENCES eg_zoom_accounts_pool(ID),
    FOREIGN KEY(course_id) REFERENCES eg_live_class_courses(ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID)
);
CREATE INDEX ON eg_zoom_scheduled_live_classes(meeting_scheduled_date);
'''


'''
This table stores the data for the network speed data of client during the live class.
We have deliberately not kept the column "origin_wl_id" in this table, as it will be concluded from foreign key realtion of column "zoom_schedule_id".

Columns details:
    • updated_connection_speed_in_megabits
        This column holds the network connection speed of the client during live class. 
        It is updated when there is a significant change in the client's connection speed when the live class is in progress.
'''
eg_scheduled_live_class_network_data = '''
CREATE TABLE eg_scheduled_live_class_network_data (
    ID SERIAL NOT NULL,
    zoom_schedule_id INTEGER NOT NULL,
    updated_connection_speed_in_megabits NUMERIC(5, 2),
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC'),
    PRIMARY KEY(ID),
    FOREIGN KEY(zoom_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID)
);
'''


'''
This table stores the data for the attendees of the schedules present in table "eg_zoom_scheduled_live_classes".
We have deliberately not kept the column "origin_wl_id" in this table, as it will be concluded from foreign key realtion of column "zoom_schedule_id".

Columns details:
    • attendee_user_id
        References the primary key column "ID" in local table "eg_%s_users". Idea of this is to hold internal user id of the person
        who hoad joined the session.
'''
eg_zoom_scheduled_class_attendee_data = '''
CREATE TABLE eg_zoom_scheduled_class_attendee_data (
    ID SERIAL NOT NULL,
    zoom_schedule_id INTEGER NOT NULL,
    attendee_user_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY(ID),
    FOREIGN KEY(zoom_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID)
);
'''


'''
Holds the analytics of playing live class courses video
    • live_class_schedule_id                        : Stored the id of video stored in eg_zoom_scheduled_live_classes
    • user_id                                       : Stored the id of user who played the video
    • date_created                                  : Time at which user played the video
    • origin_wl_id                                  : whitelabel client id to which the above user_id belongs
'''
eg_zoom_live_class_recorded_video_play_analytics = '''
CREATE TABLE eg_zoom_live_class_recorded_video_play_analytics (
    ID SERIAL NOT NULL,
    live_class_schedule_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    xda_device_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (live_class_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''


'''
Idea of this table is to store the common configuration setting which are needed to run various service in the shaman project.
Because there are many setting, which are independant of clients, due to which there was no suitable table for such use-cases.
TODO: Most of the items currently kept in ".env" should be moved here.

Currently listed configurations:
    • zoom_android_sdk_key
        Used for initializing the Zoom SDK in Android

    • zoom_android_sdk_secret
        Used for initializing the Zoom SDK in Android

    • dropbox_live_class_video_upload_access_token
        Used for uploading live class recorded lectures on Dropbox

    • dropbox_temp_data_upload_access_token
        Used for uploading videos in the temporary folder of dropbox. We need in order to prevent exposing the sensitive credentials in "dropbox_live_class_video_upload_access_token".
        And after the video has been dumped in the temporary folder, server moves it to the required folder.

    • dropbox_base_path_temp_folder
        Used to store the root location of Dropbox temporary folder.
        For security reason we never expose the credentials of dropbox app of live folder. Hence to achieve uploading on dropbox from client side,
        we first dump it in a temporary folder, and then from server side we move it into the actual folder.

    • dropbox_base_path_live_folder
        Used to store the root location of Dropbox live folder.

    • dropbox_move_data_from_temp_to_live_video_folder_access_token
        Used for moving the video dumped in the temporary folder to the actual folder. Its only used at the backend and never exposed to frontend.
        It should be noted that this is a shortlived access token and needs to be constantly renewed using the refresh token config in "dropbox_move_data_from_temp_to_live_video_folder_refresh_token_config".

    • dropbox_move_data_from_temp_to_live_video_folder_refresh_token_config
        Stores the refresh token config used to renew the access token saved in "dropbox_move_data_from_temp_to_live_video_folder_access_token".
        It is a JSON string having following structure:
        {
            'app_key': <string>,
            'app_secret': <string>,
            'refresh_token': <string>
        }
    
    • dropbox_project_everest_folder_access_token
        Used for store images to dropbox. Its only used at the backend and never exposed to frontend.
        It should be noted that this is a shortlived access token and needs to be constantly renewed using the refresh token config in "dropbox_project_everest_folder_refresh_token_config".

    • dropbox_project_everest_folder_refresh_token_config
        Stores the refresh token config used to renew the access token saved in "dropbox_project_everest_folder_access_token".
        It is a JSON string having following structure:
        {
            'app_key': <string>,
            'app_secret': <string>,
            'refresh_token': <string>
        }

    • gitlab_assign_pr_access_token
        Used for automating the task of assigning PR on Gitlab via admin panel

    • most_recent_current_affair_id
        Used to refer the current affair id that was updated last time

    • additional_users
        Used to save the list of user details for the different purpose. We are creating these users for the all client when they are registered with us.
        It is a JSON string having following structure:
        [
            {
                'user_name': <string>,
                'user_email': <string>,
                'user_pass': <string>,
                'user_phone': <string>,
                'access_level': <int>,
                'allow_to_activate_all_tests': <boolean>
            }
        ]
    
    • supported_currency_mapping
        Run the script -> util\generate\add_new_currency_in_currency_json.py to add a new currency into this key.
        To get all the supported currencies check the value inserted into this key.
        Exchange rate will be updated by the cron script on daily basis -> util\auto_update\autoUpdateCurrencyExchangeRates.py
        Before adding a new currency check whether the currency is supported by fixer.io to get its exchange rate, see full documentation here - https://fixer.io/documentation.
        Used to save the json of currency with their code:
        'currency_id' : {
            'name' : <string>,
            'code' : <string>,
            'symbol' : <string>
            'exchange_rate' : <float>
        }

    • global_user_dynamic_cards
        Used to show dynamically captured data in global user dashboard. Made basically for investor demo purpose.
        It holds JSON string of below format:
        [
            [<simple_icon_class_name>, <metric_value>, <metric_title>],
            [<simple_icon_class_name>, <metric_value>, <metric_title>],
            ....
        ]

    • apple_appstore_admin_account_config
        Stores JSON string having relevant configuration for admin account in which app is published.
        Based on our current model, as all the apps will be published from 1 account, hence we are saving it ones globally.
        {
            'app_store_connect_api_key_id'  : <string>,     # ID of the key.
            'app_store_connect_api_key_data': <string>,     # Stores the base64 encoded value of the private key's bytestring.
            'issuer_id'  : <string>,                        # Identifies the issuer who created the authentication token.
        }

    • multi_video_quality_helper_service_config
        Stores JSON string having relevant configuration multi video quality helper service.
        Its structure is as follows:
        {
            'access_key': <string>,
            'url': <string>
        }

    • edugorilla_stripe_credentials
        The idea of this key is to store Edugorilla's default stripe credentials. These credentials will be used as default stripe keys when custom stripe credentials are not available for the client.
        {
            'stripe_secret_key': <string>,
            'stripe_publishable_key': <string>
        }

    • zoom_sdk_web_update_timestamp
        This meta key tracks the last time the Zoom SDK for web was updated. It is used as a reference point to determine compatibility with the Zoom SDK for Android. 
        By comparing the last update timestamp of the web SDK to the app update timestamp of the client, we can determine if the client's app version is up to date and compatible with the new web SDK version or not.

    • fixer_api_key
        The idea of this key is to store the api key of fixer.io which provides the daily exchange rates of currency.

    • zoom_pool_usage_mail_push_threshold
        Presence of this key marks the minimum threshold of available paid Zoom accounts in pool at or below which a mail is sent to the concerned individuals about the currently available Zoom paid accounts in the pool.

    • apple_social_signup_config_key
        Stores JSON string having relevant configuration regarding apple social signup.
        {
            'team_id': <string>,                       # ID of the key.
            'apple_login_key_id': <string>,            # Identifies the user.
            'apple_login_api_key_data': <string>       # Stores the base64 encoded value of the private key's bytestring.
            'apple_signin_token_verify_url' : <string> # It stores auth url.
        }

    • default_signup_form_fields
        [
            ["full_name", <string>, <string>, <string>],
            ["email", <string>, <string>, <string>],
            ["phone", <string>, <string>, <string>],
            ["password", <string>, <string>, <string>]
        ]
    
    • phonepe_api_url
        The idea of this key is to store the production api url of the phonepe.

    • default_homepage_template_{template}_json
        The idea of this key is to store the default JSON of homepage templates that will render when that template enabled and no customization done.

    • default_base_price_sharing_prices_map
        Stores JSON string having base prices of revenue breakdown modal for base price sharing. 
        {
            'model_breakdown' : {
                'PT_1': {'30': 199, '90': 399, '180': 599, '365': 699},     Type A
                'PT_2': {'30': 99, '90': 199, '180': 299, '365': 499},      Type B
                'PT_3': {'30': 149, '90': 249, '180': 449, '365': 599},     Mega Package
                'PT_6': {'30': 299, '90': 499, '180': 699, '365': 899},     Premium Package
            },
            'uncovered_packs_breakdown' : {
                'PT_11':  '30': 199, '90': 399, '180': 599, '365': 699},    Combined multiple L2s package
                'PT_40':  '30': 99, '90': 199, '180': 299, '365': 499},     New Level 0 package
                'PT_4': {'30': 49, '90': 99, '180': 199, '365': 299},       L2 Base packages
                'PT_3000' : {'365' : 200},                                  Live Class Course Package
                'PT_1000' : {'365' : 200},                                  Video Course Package
                'PT_2000' : {'365' : 50}                                    E-Library Course Package
            }
        }
    
    • fiscal_calendar_data
        This meta key stores the apple's fiscal calendar data as a value.
        Note: Index 2-3 of the sublist is optional and will be inserted upon receiving the amount from apple.
        Sample data for the key:
        [   # 2023 calender
            ["2022-09-25 00:00:00+0000", "2022-10-29 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 1
            ["2022-10-30 00:00:00+0000", "2022-11-26 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2022-11-27 00:00:00+0000", "2022-12-31 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-01-01 00:00:00+0000", "2023-02-04 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 2
            ["2023-02-05 00:00:00+0000", "2023-03-04 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-03-05 00:00:00+0000", "2023-04-01 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-04-02 00:00:00+0000", "2023-05-06 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 3
            ["2023-05-07 00:00:00+0000", "2023-06-03 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-06-04 00:00:00+0000", "2023-07-01 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-07-02 00:00:00+0000", "2023-08-05 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 4
            ["2023-08-06 00:00:00+0000", "2023-09-02 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-09-03 00:00:00+0000", "2023-09-30 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>]
        ],
        [   # 2024 calender
            ["2023-10-01 00:00:00+0000", "2023-11-04 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 1
            ["2023-11-05 00:00:00+0000", "2023-12-02 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-12-03 00:00:00+0000", "2023-12-30 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2023-12-31 00:00:00+0000", "2024-02-03 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 2
            ["2024-02-04 00:00:00+0000", "2024-03-02 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2024-03-03 00:00:00+0000", "2024-03-30 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2024-03-31 00:00:00+0000", "2024-05-04 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 3
            ["2024-05-05 00:00:00+0000", "2024-06-01 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2024-06-02 00:00:00+0000", "2024-06-29 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2024-06-30 00:00:00+0000", "2024-08-03 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>], #Quarter 4
            ["2024-08-04 00:00:00+0000", "2024-08-31 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>],
            ["2024-09-01 00:00:00+0000", "2024-09-28 23:59:59+0000", <UTC Datetime of settlement date>, <Apple Transaction Id>, <Amount Received>]
        ]
    ]

    • default_languages_for_footer
        The idea of this key is to store default languages for the footer.
        [
            "[1, \"English\"]",
            "[2, \"हिन्दी\"]",
            "[14, \"Español\"]"
        ]

    • default_certificate_data:
        This key holds the certificate structure data for default certificates.
        [
            {
                "certificate_id": <int>,
                "fields_structure": encoded_list,
                "certificate_name": <string>,
                "default_certificate": <bool>,
                "certificate_image_path": <string>,
                "certificate_thumbnail_image_path": <string>,
                "prefill_text": list
            }
        ]

    • razor_pay_credentials_psa_key:
        This key holds the Razorpay payment gateway key for PSA.

    • razor_pay_credentials_psa_secret:
        This key holds the Razorpay payment gateway secret for PSA.

    • default_sms_cred_and_templates:
        This key holds the default EduGorilla SMS credentials template currently configured for EduMarc
        {
            "gateway_credentials":{
                "agent_code":2,
                "access_key":"<API access key>",
                "sender_id":"<sender_id>"
            },
            "sms_template_ids":{
                "4":"<SMS Template ID>"
            }
        }

        • ip2location_access_keys:
        This key stores an array of API keys used for accessing the IP2Location API. Each API key in the array is represented as a string.
        Sample DS- ["<API Key 1>", "<API Key 2>", ...]
    
    • all_video_courses_id
        This key holds the id of 'All Video Courses' course which is specifically created to represent all the video courses present in the client portal.
    
    • all_live_class_courses_id
        This key holds the id of 'All Live Class Courses' course which is specifically created to represent all the live class courses present in the client portal.
    
    • all_ebook_courses_id
        This key holds the id of 'All E-Library Courses' course which is specifically created to represent the the e-library courses present in the client portal.
    
    • product_bundle_key_coupon_group_codes
        This key contains the coupon group codes for Type A, Type B, all L2 Packages, and the Premium Package. It is used to identify and access the relevant coupon groups during product bundle key allocation.
    
    • inapp_secret_key
        This key exist to store secret key of inapp_puchage as json
        {
            "app_store_connect_api_key_id" : string data,
            "app_store_connect_api_key_data" : string data,
            "issuer_id" : string data
        }
        
    '''
eg_general_configurations_data = '''
CREATE TABLE eg_general_configurations_data (
    ID SERIAL NOT NULL,
    meta_key VARCHAR(255) UNIQUE NOT NULL,
    meta_value TEXT NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID)
);
'''


eg_login_session = '''
CREATE TABLE eg_%s_login_session (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    access_level NUMERIC(2) NOT NULL,
    token VARCHAR(255) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    ip_address INET,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID)
);
'''


############################
# Whenenver a test is started, a corrsponding test token is set in database as well as cookie, which is verified when the test
# is submitted later on, and then removed subsequently

eg_test_session = '''
CREATE TABLE eg_%s_test_session (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    test_id INTEGER NOT NULL,
    test_token VARCHAR(255) NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID)
);
'''

'''
Columns:
    • test_difficulty    : Represents the difficulty level marked by the users.
                           It has 3 values:
                            1 - Easy
                            2 - Medium
                            3 - Hard

    • test_rating        : Represents the user experience of giving the test rated between 1 to 5, 1 being worst and 5 being the best.
    • test_comment       : Any comment left by the user for the test
    • time_taken         : Total time taken by the user to complete the test
'''
eg_user_report = '''
CREATE TABLE eg_%s_user_report (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    report_insight TEXT NOT NULL,
    marks_scored NUMERIC(5, 2) NOT NULL,
    time_taken NUMERIC(5) NOT NULL,
    test_difficulty NUMERIC(1),
    test_rating NUMERIC(1),
    test_comment TEXT,
    default_language VARCHAR(5) NOT NULL,
    date_submitted TIMESTAMP WITH TIME ZONE NOT NULL,
    visited_questions_count INTEGER DEFAULT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID)
);

CREATE INDEX ON eg_%s_user_report(user_id);
'''


############################
'''
For calculating rank:

The only point of this table is to maintain the maximum marks obtaiened by a user for a given test.
This helps to calculate accurate rank, and not take into account multiple submission of same test by a user.
Hence primary key is (user_id, test_id)
'''
eg_ranker = '''
CREATE TABLE eg_%s_ranker (
    user_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    report_id INTEGER NOT NULL,
    marks_scored NUMERIC(5, 2) NOT NULL,
    time_taken NUMERIC(5) NOT NULL,
    date_submitted TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(user_id, test_id),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (report_id) REFERENCES eg_%s_user_report(ID)
);
'''

############################


############################

'''
• Some of the defined groups:
    1. Type A 1 month                      group_code: 1000
    2. Type A 12 months                    group_code: 1001
    3. Type B 1 month                      group_code: 1002
    4. Type B 12 months                    group_code: 1003

    Live Usage Coupon Groups code prefix: 1xxx
    Testing Coupon Group code prefix    : 9xxx

• level_applicable
    Currently we have introduced multi-level couponss. (L0 & L2)
    So the groups in which they belong, carry the same idea.
    This is useful while generating the JSON, because query differs based on the value of this parameter.
    But the coupons are not supposed to inherit values from group, because a group can contain multiple level coupons.

• validity
    This column is meant for informational purpose only.
    Because the real validity should be decided based on the coupons stored inside these groups.

    Still this column is created for informational purpose and is helpful to know the nature of coupon group directly
    without doing any inner joins with "eg_coupongroup_package_map" and "eg_exam_packages"
    Its values are in unit "day". Also it can be NULL because there are packages that just include all packages, hence the idea of days are un-clear.

• activation_code_only
    The JSON pop-up is generated for these coupon groups only.
    So while generating coupons we have to be very sure about their groups.
    And while generating coupon_groups we have to be very sure about their nature.

    This needded to help distinguish normal counpons (like % discount coupons) from activation codes.

• purchasable
    The flag implies whether a coupon in that coupon-group are purchasable or not
    Only if the coupon is purchasable it will be open to purchase from WL Admin dashboard
    
    Now, this flag was created, because there are coupon groups which we don't want to keep purchasable,
    like the multiple time usable coupon's group

    Also remember that the coupon issuer function that runs after the coupon group payment purchased is successfully done
    from wl_admin dashboard, is explicit fot Coupon Type 3 only.
    Hence as of now only those coupons groups should be purchasable that contain 100% of type 3 coupons
'''
eg_coupon_groups = '''
CREATE TABLE eg_coupon_groups (
    ID SERIAL NOT NULL,
    group_name VARCHAR(255) NOT NULL,
    group_code VARCHAR(4) NOT NULL UNIQUE,
    level_applicable NUMERIC(1),
    validity NUMERIC(4),
    activation_code_only BOOLEAN DEFAULT FALSE NOT NULL,
    purchasable BOOLEAN DEFAULT FALSE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    description TEXT NOT NULL,
    PRIMARY KEY(ID)
);
'''

'''
A package can occur only ones in a group.
    • This assumption is currently used in:
        • Evaluating the coupon discount
    • Also by design, it is supposed to hold only L0 packages
'''
eg_coupongroup_package_map = '''
CREATE TABLE eg_coupongroup_package_map (
    ID SERIAL NOT NULL,
    coupongroup_id INTEGER NOT NULL,
    package_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (coupongroup_id) REFERENCES eg_coupon_groups(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    UNIQUE(coupongroup_id, package_id)
);
'''
#############################
'''
Table : eg_coupon_group_payment_temp_session is used to store the temporary sessions of transactions which were not proceeded to completion
Table : eg_coupon_group_payments is used to store the successfull transaction details of payment of purchasing coupons
'''
eg_coupon_group_payment_temp_session = '''
CREATE TABLE eg_coupon_group_payment_temp_session (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    coupongroup_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_type VARCHAR(10) NOT NULL,
    amount NUMERIC(8, 2) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

eg_coupon_group_payments = '''
CREATE TABLE eg_coupon_group_payments (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    coupongroup_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_type VARCHAR(10) NOT NULL,
    amount NUMERIC(8, 2) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''
#################################
'''
Coupon Types:
    ## Type 1 (NO-LOGIN)
        • This is a percent discount type coupon meant for general audience
        • It is applied on the selling price of the package

    ## Type 3 (NO-LOGIN)
        • This is an activation code meant for general audience
        • Coupon pop-up JSON are shown for these codes only
        • It has "total_issueable" value 1, making it usable only ones in its lifetime.
        • Also it can be applied even before login, as "total_issueable" == "per_user_count",
          hence per user activation check can be bypassed.
        • Coupongroups listed under this are:
            > Type A 1, 12             : 1000, 1001
            > Type B 1, 12             : 1002, 1003
            > Testing Type A 1, 12     : 9000, 9001
            > Testing Type B 1, 12     : 9002, 9003
            > Activate package         : 1008

    ## Type 4 (LOGIN)
        • This is an activation code meant for online campaigns
        • It has "total_issueable" value 25000, making it usable multiple times in its lifetime.
        • It cannot be applied without login because "total_issueable" != "per_user_count" as "per_user_count" == 1
          Hence login is a must here unlike Type 3, because per user activation check has to be done.

    ## Type 5 (NO-LOGIN)
        • This is a percent discount type coupon meant for general audience
        • It is applied on combined bundle of ts, pi, book, e-book, video courses, live class courses.

    ## Type 6
        • It should be used for refer and earn coupon.

    ## Type 7
        • It should be used for allotting free live class courses.

    ## Type 8
        • It should be used for allotting video courses.

    ## Type 9
        • It should be used to allot e_library courses.
    ## Type 10
        • It should be used to allot combined product which includes test series, live class course, video course, e-book course.
    ## Type 11
        • It should be used to allot all test series(premium package), all live class courses, all video courses, all e-book courses.

Column details:
    • expiry_date: UTC datetime after which coupon is not valid.
    • coupon_price: The price paid by user to purchase coupon
        : ctype 3
    • max_discount: Maximum discount that can be availed.
    • min_cart_value: Minimum amount of the cart for the coupon to be applicable on
        : ctype 1, 2
    • total_issueable: Max overall amount of coupon issuable (independant of per user activation)
    • activation_count: Current overall activation count (independant of per user activation)
    • per_user_count: Max individual user activation possible
    • percent_discount: Discount (in %) to be the applied on cart value
        : ctype 1
    • local_id: This is the number printed in the Coupon hardcopy.
                It assists the operatins team to know the coupons used in a range of loacl_id.
                It starts with a larger offset, and hence not in sync with primary key
    • batch_id: "batch_id" is used to group all newly created coupons.
    • alloted_user_id: "alloted_user_id" is used to store the id of user to which coupon is alloted.

Coupon Specific details
    ctype 3
        1. Default expiry is set for 6 years

Note:
    1. Many column have been given 'NOT NULL' status to keep the new rows entry tight. Sometimes it makes no sense like keeping a default expiry date
        for type 3 coupons as 6 years. But this is in an effort to keep any future entries of columns very strict
'''
eg_coupons = '''
CREATE TABLE eg_%s_coupons (
    ID SERIAL NOT NULL,
    coupongroup_id INTEGER NOT NULL,
    coupon_type NUMERIC(2) NOT NULL,
    coupon_code VARCHAR(12) NOT NULL UNIQUE,
    coupon_price NUMERIC(8, 2) NOT NULL,
    max_discount NUMERIC(8, 2) NOT NULL,
    min_cart_value NUMERIC(8, 2) NOT NULL,
    total_issueable NUMERIC(7) NOT NULL,
    activation_count NUMERIC(7) NOT NULL DEFAULT 0,
    per_user_count NUMERIC(3) NOT NULL,
    percent_discount NUMERIC(3),
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    expiry_date TIMESTAMP WITH TIME ZONE NOT NULL,
    local_id INTEGER,
    batch_id INTEGER,
    alloted_user_id INTEGER,
    PRIMARY KEY(ID),
    FOREIGN KEY (coupongroup_id) REFERENCES eg_coupon_groups(ID),
    FOREIGN KEY (alloted_user_id) REFERENCES eg_%s_users(ID)
);
'''

'''
This table stores the fees structure against which the payment will be made in ERP module.
Important columns notes:
    • wp_product_id
        This column holds the primary key of "wp_posts" table as per the clients configured wordpress installation.
'''
eg_school_fees = '''
CREATE TABLE eg_school_fees (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    fees_name TEXT NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    curr_price NUMERIC(8, 2) NOT NULL,
    wp_product_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''


'''
Important columns notes:
    • course_logo_desktop
        Course logo desktop column is not kept madaory because we don't have the web version ready yet.
        Therefore for the time being we allow NULL values in it.
    • description
        description contains the JSON of about course and custom highlights. We allow column NULL because of existing course description is not available and custom_highlights will be optional.
        {
            "about": "Stored description of course", 
            "custom_highlights": ["Stored highlights of course"]
        }
'''
eg_video_courses = '''
CREATE TABLE eg_video_courses (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    l2_id INTEGER NOT NULL,
    course_name TEXT NOT NULL,
    course_logo_desktop TEXT,
    course_logo_mobile TEXT NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    curr_price NUMERIC(8, 2) NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    validity INTEGER,
    description JSON,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
CREATE INDEX ON eg_video_courses(origin_wl_id);
'''

'''
This table stores the mapping between the courses created in table "eg_video_courses" and the raw videos save in table "eg_video_courses_dropbox_videos".
Important columns:
    • is_free
      It decides whether a video is free to watch in the course. We are deliberately keeping this information in this table instead of "eg_video_courses_dropbox_videos",
      because we want to have that flexibility at a course level and not keep that at video level. This allows to mark a particular video as paid/free depending on the course.
      When its value is not marked "TRUE", then by defual we assume that the video needs subscription to play.
    • popularity
      It decides the position of video in the Video Course. Client can change the position of video according to the course.
    • parent_id
      Used to reference 'eg_course_videos_classification' in order to get details of the parents of the course videos.
      Absence of a value indicates no parent is present.
      Parent here refers to the further classification of the videos beyond just belonging to a particular video course.
      E.g., a Video Course named Science could have a classification as Physics, Chemistry, and Bio for a L2 ID named Class 10.
'''
eg_video_course_and_video_mapping = '''
CREATE TABLE eg_video_course_and_video_mapping (
    ID SERIAL NOT NULL,
    course_id INTEGER NOT NULL,
    video_id INTEGER NOT NULL,
    is_free BOOLEAN,
    popularity INTEGER NOT NULL DEFAULT 0,
    parent_id INTEGER,
    PRIMARY KEY (ID),
    UNIQUE(course_id, video_id),
    FOREIGN KEY (course_id) REFERENCES eg_video_courses(ID),
    FOREIGN KEY (video_id) REFERENCES eg_video_courses_dropbox_videos(ID),
    FOREIGN KEY (parent_id) REFERENCES eg_course_videos_classification(ID)
);
'''

'''
This table ('eg_course_videos_classification') stores the parent details of the added hierarchy level in video courses:
    • parent_name
      Used to store the parent name of the video course video which references its primary key (ID)
    • video_course_id
      Used to reference the eg_video_courses (ID)
    • popularity
      It decides the position of folder in the Video Course. Client can change the position of folder according to the course.

    Adding the 'UNIQUE(parent_name, video_course_id)' constraint to a TEXT column will be taxing for the DB and thus, has been avoided.
'''
eg_course_videos_classification = '''
CREATE TABLE eg_course_videos_classification (
    ID SERIAL NOT NULL,
    parent_name TEXT NOT NULL,
    video_course_id INTEGER NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (ID),
    FOREIGN KEY (video_course_id) REFERENCES eg_video_courses(ID)
);
'''

'''
This table stores the video information that will later be used in the mapping with the recorded courses in table "eg_video_course_and_video_mapping".
Column details:
    • origin_wl_id            : Client ID of the domain in which this video was uploaded. All video ownership will be associated with that client.
    • user_id                 : User id of the user in domain of "origin_wl_id" who uploaded the video.
    • duration                : Total video time in seconds.
    • l2_id                   : L2 id for which this video is relevant. Refres to entry in "eg_exams"
    • question_topic_tag_id   : Question topic tag for which this video is relevant. Refers to the entry in "eg_global_question_tags"
    • language_id             : Language ID that has primarily been used for voice in the video. The definition of the language ID comes from the file "static/json/languages_map.json"
                                We have kept it to have "NULL" to not impose any strict contraints on the people uploading the video.
    • dropbox_video_file_id   : Every file that is uploaded on dropbox has a unique ID associated with it. After uplaoding the file on dropbox we save
                                its reference as well for later internal use if needed.
    • share_with_other_domains: When videos are marked to be shared with other domains then it can be accessed. Otherwise only those videos can
                                be accessed by domains if they have ownership over it.
    • total_views             : Total number of times the video has been played. Currently we are calculating this using number of times the play URL was
                                retrieved from the server. All client devices are created such that they ask for video play URL only when its getting played.
                                Also this count is not increased when videos are played from wl_admin. Its only increased when videos are played on client devices.
    • study_material          : Stores the data of study material attached to the video. It stores the array of array.
                                Sample DS:-
                                    [
                                        [
                                            "dropbox_file_id",
                                            "file_name_1",
                                            "dropbox_path"
                                        ],
                                    ]
    • active                  : Stores the boolean value to show or hide the video from course. By default it is active.
    • multi_quality_data      : This column is used to store video data in multiple qualities for an original uploaded video. It stores this data into an array of arrays.
                                Sample DS:-
                                    [
                                        [
                                            video_quality,
                                            "dropbox_file_id",
                                            "dropbox_path"
                                        ],
                                    ]
    • dropbox_file_size       : This column is used to store the size of the video file uploaded on dropbox. It is stored in MB.

    • resolution                : It stores the highest resolution among the uploaded versions of the video and its multi-quality versions.  
'''
eg_video_courses_dropbox_videos = '''
CREATE TABLE eg_video_courses_dropbox_videos (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    video_name TEXT NOT NULL,
    dropbox_video_path TEXT NOT NULL,
    dropbox_video_file_id TEXT,
    dropbox_video_thumbnail_path TEXT,
    dropbox_video_thumbnail_file_id TEXT,
    dropbox_video_thumbnail_preview_url TEXT,
    duration NUMERIC(7, 2) NOT NULL,
    language_id INTEGER,
    share_with_other_domains BOOLEAN,
    l2_id INTEGER,
    linked_live_class_schedule_id INTEGER,
    question_topic_tag_id INTEGER,
    total_views INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN DEFAULT TRUE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    study_material TEXT,
    multi_quality_data TEXT,
    dropbox_file_size NUMERIC(8, 2),
    resolution INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (question_topic_tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (linked_live_class_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID)
);
'''

'''
Holds mapping for video_id and question topic tags.
    • video_id         : Stored the id of video stored in eg_video_courses_dropbox_videos
    • que_tag_id       : Question tag ID which is mapped to this video
'''
eg_video_id_global_question_tags_mapping = '''
CREATE TABLE eg_video_id_global_question_tags_mapping (
    ID SERIAL NOT NULL,
    video_id INTEGER NOT NULL,
    que_tag_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (video_id, que_tag_id),
    FOREIGN KEY (que_tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (video_id) REFERENCES eg_video_courses_dropbox_videos(ID)
);
'''

'''
This table stores the ebook courses information.
Column details:
    • origin_wl_id            : Client ID of the domain in which this ebook was uploaded. All ebook ownership will be associated with that client.
    • user_id                 : User id of the user in domain of "origin_wl_id" who uploaded the ebook.
    • l2_id                   : L2 id for which this ebook is relevant. Refres to entry in "eg_exams".
    • course_name             : Name of the course.
    • course_logo_mobile      : Course logo which is to be shown in mobile.
    • orig_price              : Store the original price (Maximum Retail Price / MRP).
    • curr_price              : Store the current price (Net Selling Price / NSP).
    • active                  : Current status of the course. It should be default active as it is easy for client to show course as soon as he creates the course.
    • date_created            : Date on which the course is created.

Important columns notes:
    • course_logo_desktop
        Course logo desktop column is not kept madaory because we don't have the web version ready yet.
        Therefore for the time being we allow NULL values in it.
    • description
        description contains the JSON of about course and custom highlights. We allow column NULL because of existing course description is not available and custom_highlights will be optional.
        {
            "about": "Stored description of course", 
            "custom_highlights": ["Stored highlights of course"]
        }
'''
eg_ebook_courses = '''
CREATE TABLE eg_ebook_courses (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    l2_id INTEGER NOT NULL,
    course_name TEXT NOT NULL,
    course_logo_desktop TEXT,
    course_logo_mobile TEXT NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    curr_price NUMERIC(8, 2) NOT NULL,
    active BOOLEAN,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    description JSON,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
This table stores the mapping between the courses created in table "eg_ebook_courses" and the raw ebooks save in table "eg_ebook_courses_dropbox_ebooks".
Important columns:
    • course_id
        ID of the ebook course added in table 'eg_ebook_courses'
    • ebook_id
        ID of the ebook added in table 'eg_ebook_courses_dropbox_ebooks'
    • is_free
        It decides whether a ebook is free to watch in the course. We are deliberately keeping this information in this table instead of "eg_ebook_courses_dropbox_ebooks",
        because we want to have that flexibility at a course level and not keep that at ebook level. This allows to mark a particular ebook as paid/free depending on the course.
        When its value is not marked "TRUE", then by defual we assume that the ebook needs subscription to play.
    • popularity
        It decides the position of ebook in the ebook Course. Client can change the position of ebook accoriding to the course.
    • parent_id
      Used to reference 'eg_ebook_course_classification' in order to get details of the parents of the course E-Books.
      Absence of a value indicates no parent is present.
      Parent here refers to the further classification of the e-books beyond just belonging to a particular E-Book course.
      E.g., a E-Book Course named Science could have a classification as Physics, Chemistry, and Bio for a L2 ID named Class 10.
'''
eg_ebook_course_and_ebook_mapping = '''
CREATE TABLE eg_ebook_course_and_ebook_mapping (
    ID SERIAL NOT NULL,
    course_id INTEGER NOT NULL,
    ebook_id INTEGER NOT NULL,
    is_free BOOLEAN,
    popularity INTEGER NOT NULL DEFAULT 0,
    parent_id INTEGER,
    PRIMARY KEY (ID),
    UNIQUE(course_id, ebook_id),
    FOREIGN KEY (course_id) REFERENCES eg_ebook_courses(ID),
    FOREIGN KEY (ebook_id) REFERENCES eg_ebook_courses_dropbox_ebooks(ID),
    FOREIGN KEY (parent_id) REFERENCES eg_ebook_course_classification(ID)
);
'''

'''
This table ('eg_ebook_course_classification') stores the parent details of the added hierarchy level in E-Book courses:
    • parent_name
      Used to store the parent name of the E-Book course video which references its primary key (ID)
    • ebook_course_id
      Used to reference the eg_ebook_courses (ID)

    Adding the 'UNIQUE(parent_name, ebook_course_id)' constraint to a TEXT column will be taxing for the DB and thus, has been avoided.
'''
eg_ebook_course_classification = '''
CREATE TABLE eg_ebook_course_classification (
    ID SERIAL NOT NULL,
    parent_name TEXT NOT NULL,
    ebook_course_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (ebook_course_id) REFERENCES eg_ebook_courses(ID)
);
'''

'''
This table stores the ebook information that will later be used in the mapping with the recorded courses in table "eg_ebook_course_and_ebook_mapping".
Column details:
    • origin_wl_id            : Client ID of the domain in which this ebook was uploaded. All ebook ownership will be associated with that client.
    • user_id                 : User id of the user in domain of "origin_wl_id" who uploaded the ebook.
    • duration                : Total ebook time in seconds.
    • question_topic_tag_id   : Question topic tag for which this ebook is relevant. Refers to the entry in "eg_global_question_tags"
    • lang_code               : Language code used to store the language in the ebook. The definition of the language code comes from the file "static/json/languages_map.json"
                                We have kept it to have "NULL" to not impose any strict contraints on the people uploading the ebook.
    • dropbox_ebook_file_id   : Every file that is uploaded on dropbox has a unique ID associated with it. After uplaoding the file on dropbox we save
                                its reference as well for later internal use if needed.
    • share_with_other_domains: When ebooks are marked to be shared with other domains then it can be accessed. Otherwise only those ebooks can
                                be accessed by domains if they have ownership over it.
    • total_views             : Total number of times the ebook has been opened. Currently we are calculating this using number of times the PDF opening URL was
                                retrieved from the server. All client devices are created such that they ask for ebook opening URL only when its getting opened.
                                Also this count is not increased when ebooks are opened from wl_admin. Its only increased when ebooks are opened on client devices.
    • active                  : Stores the boolean value to show or hide the ebook from course. By default it is active.
    • dropbox_file_size       : This column is used to store the size of the ebook file uploaded on dropbox. It is stored in MB.
'''
eg_ebook_courses_dropbox_ebooks = '''
CREATE TABLE eg_ebook_courses_dropbox_ebooks (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    ebook_name TEXT NOT NULL,
    dropbox_ebook_path TEXT NOT NULL,
    dropbox_ebook_file_id TEXT NOT NULL,
    lang_code INTEGER,
    share_with_other_domains BOOLEAN,
    question_topic_tag_id INTEGER,
    total_views INTEGER NOT NULL DEFAULT 0,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    dropbox_file_size NUMERIC(8, 2),
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (question_topic_tag_id) REFERENCES eg_global_question_tags(ID)
);
'''

'''
This table stores the packages that are designed for personal interviews.
As this feature is experimental we are keeping it global for exclusive use by priviledge client.
'''
eg_personal_interview_packages = '''
CREATE TABLE eg_personal_interview_packages (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    pi_sessions_count INTEGER NOT NULL,
    curr_price NUMERIC(8, 2) NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    description TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY(ID),
    UNIQUE(l2_id, pi_sessions_count)
);
'''

'''
This table stores the inapp purchase products registered with apple for a given iOS app. 
Column details:
    • product_iap_id           : ID of the created in-app product.
    • product_iap_reporting_id : A unique alphanumeric ID that is used for reporting. After you use a Product ID for one product, it can’t be used again, even if the product is deleted.
    • product_iap_name         : Name of product displayed to user.
    • price                    : Price of the product corresponding to one of Apple's tier pricing.
'''
eg_apple_inapp_purchase_products = '''
CREATE TABLE eg_apple_inapp_purchase_products (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    product_iap_id VARCHAR(255) NOT NULL,
    product_iap_reporting_id VARCHAR(255) NOT NULL,
    product_iap_name TEXT NOT NULL,
    price NUMERIC(8, 2) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(origin_wl_id, product_iap_reporting_id)
);
'''

eg_apple_ios_app_live = '''
CREATE TABLE eg_apple_ios_app_live (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    version_code TEXT NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(origin_wl_id, version_code)
);
'''

'''
For testpackages that will be offered
    • validity is in days

"pack_type"
    • This column holds the category of package. Category doesn't only mean the type of package like "Type A",
      "Type B", but also the capability of the package, like "Ability to unlock 1 L0", "Ability to unlock multiple L0"
    • For each of the pack_type, there will be an entry in the settlement relationship for the whitelabel client
    • Types:
        • PT_1 : Unlocks 1 Type A L0
        • PT_2 : Unlocks 1 Type B L0
        • PT_3 : Unlocks all Type B L0
        • PT_4 : Unlocks 1 L2
        • PT_5 : Unlocks 1 L3
        • PT_6 : Unlocks all L0
        • PT_7 : Unlock multiple L3: All the Prelims exam in Banking & Insurance (L3_ids: 14672, 14670, 16760, 14676, 14678, 1815, 15821, 1753, 4210, 4273)
        • PT_8 : Unlock multiple L0: Bank-Insurance-SSC-Railway (Type 1) : Client needed to allot different test limit on same (Prefere this pack type to unlock multiple L0 untill the PT_8 & PT_9 not get merged)
        • PT_9 : Unlock multiple L0: Bank-Insurance-SSC-Railway (Type 2) : Client needed to allot different test limit on same
        • PT_10: Unlock multiple L3: Unlock L3s for SBI Mains (L3_ids: 14677, 14679)
        • PT_11: Unlock multiple L2: Currently used for combo packs like IBPS SO + Infosys
        • PT_12: Unlocks all Type A L0
        • PT_40: Unlock L0 (New Level 0) only for particular client (678)
        
        Note: PT_1000: This is a special pack type which is reserved for video courses present in table "eg_video_courses". Hence no package should be created in this table of that pack type as it holds a special meaning.
              Currently this value of "PT_1000" is only hard-coded in .env, and rest all places inherits value from there.

"bundle_id"
    • This column is meant to identify packages that belong to the same "group".
      By "group", it implies that they unlock the same exams, but differ in terms of validity, as a consequence of which they can differ in price as well.
    • Hence packages in same group will have matching bundle_id
    • As of now they are supposed to be automatically updated by the utility "util/auto_update/autoAssignBundleIdToPackages.py"

"level_applicable" implies the level on which the package is applicable
    • 0: Applicable on level 0
    • 1: Applicable on level 1
    • 2: Applicable on level 2

"visibility" implies whether the normal users will be able to see.
But even if the package is not visible, it can be bought by coupons, that activate it directly.
    • 9: Visible to normal users like in UI
    • 0: Non-visibe in UI
'''
eg_exam_packages = '''
CREATE TABLE eg_exam_packages (
    ID SERIAL NOT NULL,
    pack_name VARCHAR(255) NOT NULL,
    pack_type VARCHAR(5) NOT NULL,
    bundle_id INTEGER NOT NULL,
    description TEXT NOT NULL,
    price NUMERIC(8, 2) NOT NULL,
    orig_price NUMERIC(8, 2) NOT NULL,
    validity NUMERIC(4) NOT NULL,
    level_applicable NUMERIC(1) NOT NULL,
    visibility NUMERIC(1) NOT NULL DEFAULT 9,
    PRIMARY KEY (ID)
);
'''

'''
This table holds package id from eg_exam_packages and  the original theoritical exam_id or section_id for which it was created.
Reasons for having this table:
    • To allow many to many mapping of a package or exams at the same level (right now L0, L2 is introduced)
    • To ensure that the l3 ids stored in "eg_l3_id_package_map", are in "SYNC" & "UPDATED". Both these aspects are discussed below
        • SYNC:
            Content team makes an L2 or L1 change its parent to a different L0.
            So the L3 ids in "eg_l3_id_package_map" gets outdated, as the L3 which is still associated to a package ID is now,
            in a different hierarchy.
        • UPDATED:
            To allow auto add update entried in  "eg_l3_id_package_map" whenever a new L1 or L2 is created,
            based on the relation defined in this table.

Also we are having both the columns "exam_id", "section_id" because the offered package can be from any level L0, L1, L2, L3.
So "section_id" becomes relevant if the offered package belongs to level 3.

You may also notice the UNIQUE constraint. Ideally we want the triplet (package_id, exam_id, section_id) to be unique.
But we can't express this as one of the columns among "exam_id", "section_id" can be NULL. So we are expressing individually.
And individual pairing won't be an issue if any column is NULL and yet the pair is exactly same.
'''
eg_examid_package_map_theoretical = '''
CREATE TABLE eg_examid_package_map_theoretical (
    ID SERIAL NOT NULL,
    package_id INTEGER NOT NULL,
    exam_id INTEGER,
    section_id INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (section_id) REFERENCES eg_sections(ID),
    UNIQUE(package_id, exam_id),
    UNIQUE(package_id, section_id)
);
'''

'''
For storing the varibale exam package parameters to be sold by whitelabel clients.
Therse parameters are:
    • pack_name                 : The name set for the package by wl clients. Sometimes client want's exclusive control on package names
                                  The convention to update "pack_name" is never applicable on per package basis.
                                  It always happens on a per bundle basis. This implies that all the package belonging to the same bundle will have same "pack_name"
    • pack_descr                : Auto description based on the subscribed exam list (Gets dynamically updated on tests import / upload )
    • pack_orig_price           : C.P. decided by the local player (Cannot be less than the selling price of package defined in eg_exam_packages)
    • pack_curr_price           : S.P. decided by the local player (Cannot be less than the selling price of package defined in eg_exam_packages)
    • l5_test_count             : The count of tests subscribed by the candidate in that package (Gets dynamically updated on tests import / upload)
    • l5_nonfree_tests_allowed  : The number of non-free tests to be allowed to students for this package purchase
                                  This column is only relevant when the feature "ft_allow_package_l5_test_limit" is enabled.

Also only if a reference of the original exam id exists in this table, it will be shown for WL Client.
'''
eg_exam_package_wl_client = '''
CREATE TABLE eg_%s_exam_package_wl_client (
    ID INTEGER UNIQUE NOT NULL,
    pack_name VARCHAR(255) NOT NULL,
    pack_descr TEXT NOT NULL,
    pack_orig_price NUMERIC(8, 2) NOT NULL,
    pack_curr_price NUMERIC(8, 2) NOT NULL,
    l5_test_count INTEGER NOT NULL DEFAULT 0,
    l5_nonfree_tests_allowed INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (ID) REFERENCES eg_exam_packages(ID)
);
'''

'''
Below table is meant to hold the the L3 children of the packages created at various levels (L0, L2, L3).
This is to allow for quick lookup of the package when L3 id is passed to the server.

This table thus encapsulates the idea that if it holds L3s, then packages can be cerated only till L3s.
Earlier it used to be till L2s, but with new requirements, it evolved accordingly.
'''
eg_l3_id_package_map = '''
CREATE TABLE eg_l3_id_package_map (
    ID SERIAL NOT NULL,
    l3_id INTEGER NOT NULL,
    package_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l3_id) REFERENCES eg_sections(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    UNIQUE(l3_id, package_id)
);
'''

'''
This table is meant to hold only the active package currently owned by user.
When their package expires, its entry from this table is automatically removed.
Its just to make quick lookups during L2 single page load which decides whether to show tests in unlocked fashion to the current user.
This prevents the hassle of date comparisons, as it would be needed if done through "eg_payment_transactions",
because we have validity of package, instead of explicit expiry time of transaction.

Columns:
    • l5_nonfree_tests_attempted
        For clients with the feature "ft_allow_package_l5_test_limit" enabled,
        we maintain an exclusive count of non_free tests attempted by students.
        This count will be used to expire the package after the user had completed his quota.

        Also we keep this column value up-to-date even when the feature "ft_allow_package_l5_test_limit" is not enabled,
        because if the client switches to enable that feature then the records should be ready to support that.
'''
eg_user_id_package_map = '''
CREATE TABLE eg_%s_user_id_package_map (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    package_id INTEGER NOT NULL,
    transaction_id INTEGER NOT NULL,
    l5_nonfree_tests_attempted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    FOREIGN KEY (transaction_id) REFERENCES eg_%s_payment_transactions(ID)
);
'''

############################
# Tables related to transaction

'''
This has a mapping for transaction token between user & product that he will be buying.
Its generated after the user has clicked on "Proceed to Payment" in package details page.
This will be kept for a limited lifetime, and will be cleaned after the user has successfully purchased.

Thus its prsence can serve to keep a track of unsuccessfull payment, so that user can continue if anything went wrong in between.

The idea of the following fields are expressed below:
    • txnid             : Local transaction id for edugorilla shared to users
    • gateway_txnid     : Payment gateway transaction id that may be required for any verification purpose
    • gateway_type      : Name of payment gateway used
    • amount            : Price for the package. Currently its alolows for "NULL" value because of a design mistake.
                          Earlier there was no "amount" column in the table. Later it was added, and until we don't fill it the values,
                          "NOT NULL" contraint can't be set. Now not all transactions succeed to the payment transactions, and hence we might not know the exact
                          value of an order.
                          TODO: Add "NOT NULL" contraint
    • client_earning    : Earnings made by client on the sales amount
    • client_earning_relationship_id
                        : The revenue realtionship id that client has with the affiliate
    • extra_order_data  : The idea of this column is extensively documents in table "eg_payment_transactions"
    • ebook_course_id   : Ebook course purchased in the transaction

Now we have introduced the idea of optional columns in this table to prevent overloading tables of all clients, for features that we know will be enabled only for a substantial lower number of clients.
Below listed columm correspond to features belonging to that optional category:
    • erpsf_id

Note: In the post payment stage, "gateway_txnid" will be used for completing the current order.
'''
eg_payment_temp_session = '''
CREATE TABLE eg_%s_payment_temp_session (
    ID SERIAL NOT NULL,
    txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_type VARCHAR(10) NOT NULL,
    user_id INTEGER NOT NULL,
    coupon_id INTEGER,
    package_id INTEGER,
    pi_package_id INTEGER,
    book_id INTEGER,
    video_course_id INTEGER,
    live_class_course_id INTEGER,
    ebook_course_id INTEGER,
    extra_order_data TEXT,
    amount NUMERIC(8, 2),
    client_earning NUMERIC(8, 2),
    client_earning_relationship_id INTEGER,
    xda_device_id INTEGER NOT NULL,
    android_app_package_version_id INTEGER,
    ref_user_id INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (coupon_id) REFERENCES eg_%s_coupons(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    FOREIGN KEY (pi_package_id) REFERENCES eg_personal_interview_packages(ID),
    FOREIGN KEY (video_course_id) REFERENCES eg_video_courses(ID),
    FOREIGN KEY (live_class_course_id) REFERENCES eg_live_class_courses(ID),
    FOREIGN KEY (ebook_course_id) REFERENCES eg_ebook_courses(ID),
    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID),
    FOREIGN KEY (client_earning_relationship_id) REFERENCES eg_affiliate_client_revenue_relationship(ID),
    FOREIGN KEY (ref_user_id) REFERENCES eg_%s_users(ID)
);
'''

'''
This table will be used by the payment webhook handler to obtain the "origin_wl_id" for the whitelabel client using the "gateway_txnid" of transaction.
Its created because the same webhook handler will be called by the various payment gateways which dont have any awareness of the 
"origin_wl_id" that they are responsible for.
'''
eg_payment_webhook_temp_session = '''
CREATE TABLE eg_payment_webhook_temp_session (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
If the transactions are successfull, they will have an entry in here
The idea of the following fields are expressed below:
    • package_id                   : Package purchased in the transaction (Currently it only signifies testseries package)
    • pi_package_id                : Personal interview package bought by user in the transaction
    • book_id                      : Book purchased in the transaction
    • video_course_id              : Video course purchased in the transaction
    • ebook_course_id              : Ebook course purchased in the transaction
    • coupon_id                    : Its optional as a coupon might not be used to purchase a particular package (Currently its only applicable on testseries)
    • txnid                        : Local transaction id for edugorilla shared to users
    • gateway_txnid                : Payment gateway transaction id that may be required for any verification purpose
    • gateway_type                 : Name of payment gateway used
    • order_status_book            : Status of the book order in transaction.
                                     This column can have following possible values:
                                     null: For any transaction if book_id is not null and order_status_book is null. It indicates that we have recieved the order for book.
                                     0:    Order Updated to Repro. This status indicates that we have successfully created order at Repro end.
                                     1:    Invoice updated to Repro.
                                     2:    Printed. This value indicates that we have recieved Printed status for book from Repro.
                                     3:    Pick complete. Transporter has picked the book from REPRO.
                                     4:    Shipped. This value indicates that the book has been shipped from repro and we'll find the awb no and transporter details in extra_order_data column.
                                     5:    Delivered. This value indicates that book has been delivered.
                                     6:    Rejected. Order has been rejected from REPRO.
    • order_status_pi              : Status of the PI order in transaction. True stands for completed order. False stands for pending order
    • order_status_book_history    : Store the history of the diffrent status of the book order in JSON Format
                                     {
                                         "0": "Order Processed",
                                         "1": "Invoice Sent",
                                         "2": "Book Printed",
                                         "3": "Book Picked",
                                         "4": "Book Shipped",
                                         "5": "Book Delivered",
                                         'ship_by_date': "Expected Ship By"
                                     }
    • order_processed_date_pi      : Date P.I was scheduled with user
    • extra_order_data             : Extra order is NULL when the user purchases only Testseries package as the existing columns are enough to tell everything about the transaction.
                                     When user buys any package except Testseries (E.g. PI or Book) it will be a JSON string storing extra information that will come handy when dealing with them.
 
                                     When 'extra_order_data' not NULL, then it can grow to have a maximum of below keys:
                                     {
                                         shipping_info: {                          # 'shipping_info' key will only be there if a book was purchased
                                             'name': <text>,
                                             'email': <text>,
                                             'phone': <text>,
                                             'address': <text>,
                                             'city': <text>,
                                             'state': <text>,
                                             'pincode': <text>,
                                             'landmark': <text>,
                                             'alternate_phone: <text>
                                         },
                                         packages_price: {
                                             'ts': <float>,                        # 'ts' key will only be there if Testseries package was purchases
                                             'pi': <float>,                        # 'pi' key will only be there if Personal Interview package was purchases
                                             'book': <float>,                      # 'book' key will only be there if book was purchased
                                             'vdco': <float>,                      # 'vdco' key will only be there if video course was purchased
                                             'ebco': <float>,                      # 'ebco' key will only be there if eBook course was purchased
                                             'lcco': <float>                       # 'lcco' key will only be there if live class course was purchased
                                             'erpsf': <float>                      # 'erpsf' key will only be there if ERP school fees was purchased
                                         },
                                         pi_session_info: {                        # 'pi_session_info' key will be created after an unpdate regarding pi is recieved for the first time from order status page
                                             'pi_session_no': <scheduled date>     # 'pi_session_no' will be incrementing integer based on updation from order status page. it's value will store the session scheduled date
                                         },
                                         book_order_info: {                        # 'book_order_info' key will only be there after order status has been updated from Repro end
                                             'awb': <text>,
                                             'transporter_name': <text> 
                                         }
                                     }
    • amount_received_in_inr       : It stores the base price(in INR) of clients that support the international currency.
                                     The value for this column will be sent by Razorpay when we will bring a transaction in international currency.
                                     Note: Razorpay will send the amount in INR into the "base_amount" key after the success of the payment.
    
    • settlement_date               : This coloums holds the settlement date for edugorilla and client as well and also UTR NO. It holds a json which has 'eg' and 'cl' and 'utr', where 
                                      'eg' key holds EduGoriulla's settlement date , 'cl' key holds clients's settlement date and 'utr' holds UTR NO.
                                      {
                                        "eg" : "2023-10-16 10:17:53.482702+00",  # settlement date for edugorilla
                                        "cl" : "2023-10-18 10:17:53.482702+00", # settlement date for client
                                        "utr" : <UTR No>
                                      }

Now we have introduced the idea of optional columns in this table to prevent overloading tables of all clients, for features that we know will be enabled only for a substantial lower number of clients.
Below listed columm correspond to features belonging to that optional category:
    • erpsf_id

Note: In the post payment stage, "gateway_txnid" will be used for completing the current order.
'''
eg_payment_transactions = '''
CREATE TABLE eg_%s_payment_transactions (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    package_id INTEGER,
    pi_package_id INTEGER,
    book_id INTEGER,
    video_course_id INTEGER,
    live_class_course_id INTEGER,
    ebook_course_id INTEGER,
    extra_order_data TEXT,
    coupon_id INTEGER,
    txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
    gateway_type VARCHAR(10) NOT NULL,
    amount NUMERIC(8, 2) NOT NULL,
    amount_received_in_inr NUMERIC(8, 2),
    client_earning NUMERIC(8, 2),
    client_earning_relationship_id INTEGER,
    xda_device_id INTEGER NOT NULL,
    android_app_package_version_id INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    ref_user_id INTEGER,
    order_status_book INTEGER,
    order_status_pi BOOLEAN NOT NULL DEFAULT FALSE,
    order_status_book_history TEXT,
    order_processed_date_pi TIMESTAMP WITH TIME ZONE,
    settlement_date TEXT,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    FOREIGN KEY (pi_package_id) REFERENCES eg_personal_interview_packages(ID),
    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID),
    FOREIGN KEY (video_course_id) REFERENCES eg_video_courses(ID),
    FOREIGN KEY (live_class_course_id) REFERENCES eg_live_class_courses(ID),
    FOREIGN KEY (ebook_course_id) REFERENCES eg_ebook_courses(ID),
    FOREIGN KEY (coupon_id) REFERENCES eg_%s_coupons(ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID),
    FOREIGN KEY (client_earning_relationship_id) REFERENCES eg_affiliate_client_revenue_relationship(ID),
    FOREIGN KEY (ref_user_id) REFERENCES eg_%s_users(ID)
);
'''


############################

'''
Issues raised by users are dumped in database and a ticket is created on Freshdesk for those.
'''
eg_report_question = '''
CREATE TABLE eg_%s_report_question (
    ID SERIAL,
    user_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    q_id VARCHAR(255) NOT NULL,
    sec_id VARCHAR(255) NOT NULL,
    dropdown_code INTEGER NOT NULL,
    user_comment TEXT,
    date_submitted TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    status NUMERIC(1) NOT NULL,
    xda_device_id INTEGER NOT NULL,
    android_app_package_version_id INTEGER,
    freshdesk_ticket_id INTEGER UNIQUE,
    PRIMARY KEY (ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID)
);
'''

'''
Below table holds the various ticket types specified in Freshdesk. E.g.: L5 Data Issue, Whitelabel Enquiry, Feature Request, etc.
NOTE: The column "ticket_type" allows NULL values to accept tickets that might be created in future without having any issues.
'''
eg_freshdesk_ticket_types = '''
CREATE TABLE eg_freshdesk_ticket_types (
    ID SERIAL NOT NULL,
    ticket_type VARCHAR(255) UNIQUE,
    PRIMARY KEY (ID)
);
'''

'''
Below table holds the question error type that is associated with a L5 raised ticket. E.g. Wrong Question, Wrong Options, Incomplete Question, etc.
NOTE: The column "question_error_type" allows NULL values to accept tickets that might be created in future for a question without a type.
      In these situations it better to accept and later when sanitization is taken up, we can figure out the nuances.
'''
eg_freshdesk_l5_question_error_types = '''
CREATE TABLE eg_freshdesk_l5_question_error_types (
    ID SERIAL NOT NULL,
    question_error_type VARCHAR(255) UNIQUE,
    PRIMARY KEY (ID)
);
'''

'''
Below table is updated only via Freshdesk webhooks, and never by local operations.
Its created so that local analytics can be done to answer questions like:
    >> How many tickets are currently open for a given exam ?
    >> How many of the enquiries are for whitelabel ?

So the main idea is that local tables ("eg_report_question") are good from a storage point of view.
But from an analytics stand-point, they pose a challenge as all local table union might be needed to draw actionable insights.

Columns description:
    • l5_id
        Refernce to the L5 test against which the issue was created.
        By creating this, we are just duplicating the data present in local table, but as mentioned in the beginning,
        it is currently done to extract analytics on a higher level such as ability to figure out which exam level has the most issues.

        NOTE: This column is not having "NOT NULL" constraint.
        It is so because many tickets are raised independant of test ids. These can be feedback tickets or whitelabel enquiry.
        It helps in those cases to capture the tickets.

    • l5_id_deleted
        These are the tickets on freshdesk that were raised against a Test (they have Test ID in their title, but the local test was deleted from "eg_tests" table)
        When these cases are figured out in the system then this column is explicitly set as TRUE for later analytics.

        NOTE: This column is not having "NOT NULL" constraint.
        It is so because there can be freshdesk tickets which are not for any test.
        Therefore in those cases setting it to False, would imply that local test id exists. We set it to NULL in those cases.

    • date_created
        UTC time when ticket was created on freshdesk. This value is directly taken from data present in freshdesk ticket.

    • last_update_date
        UTC time when the current row was last updated. Its used so that later we can verify whether all the tickets are getting
        updated by the freshdesk insight update utility.

    • freshdesk_ticket_source
        The channel through which the ticket was created. The following are the sources with their integer keys
            1. Email           : 1
            2. Portal          : 2
            3. Phone           : 3
            4. Chat            : 7
            5. Mobihelp        : 8
            6. Feedback Widget : 9
            7. Outbound Email  : 10

    • freshdesk_ticket_status
        Status of the ticket created. Status can be
            1. Open            : 2
            2. Pending         : 3
            3. Resolved        : 4
            4. Closed          : 5

'''
eg_freshdesk_ticket_insight = '''
CREATE TABLE eg_freshdesk_ticket_insight (
    ID SERIAL NOT NULL,
    freshdesk_ticket_id INTEGER UNIQUE NOT NULL,
    freshdesk_ticket_type_id INTEGER NOT NULL,
    l5_id INTEGER,
    l5_id_deleted BOOLEAN,
    l5_question_error_type_id INTEGER,
    freshdesk_ticket_source NUMERIC(2) NOT NULL,
    freshdesk_ticket_status NUMERIC(1) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (freshdesk_ticket_type_id) REFERENCES eg_freshdesk_ticket_types(ID),
    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (l5_question_error_type_id) REFERENCES eg_freshdesk_l5_question_error_types(ID)
);
'''


############################################ OFFER TABLES #####################################################

'''
Offers can be of following types:
A. Type 1: Branding offers
        These are branding offers meant to display a branding image and a target URL associated with that image.
        When a user clicks on this image, target URL will be opened. Image has to be uploaded in 2 dimensions: mobile & desktop
        Hence while creating them, we need to choose the following:
            1. Image Onclick target URL
            2. Image (mobile and desktop)

        Structure of "offer_info": {"target_url": "", "image_urls": ["<desktop_image>", "<mobile_image>"]}

B. Type 2: Package Promotional Offers
        These offers are used to promote existing packages offerred on testseries website and any coupon that
        can be applied on it.
        Hence while creating them, we need to choose the following:
            1. Target Package
            2. Auto apply coupon (optional)
            3. Image (mobile and desktop)

        Structure of "offer_info": {"coupon_code": "", "image_urls": ["<desktop_image>", "<mobile_image>"]}

Column description:
    • package_id
            This column is NULL for "Type 1" offers.
            Also its kept as a column instead of keeping in "offer_info" so that "Type 2" offers can be filtered
            at SQL query (this is needed for single apps) without needing to parse JSON.
    • popularity
        This column is to deside the order of the offers
'''
eg_offers = '''
CREATE TABLE eg_%s_offers (
    ID SERIAL,
    offer_name VARCHAR(255) NOT NULL,
    offer_info TEXT NOT NULL,
    offer_type NUMERIC(1) NOT NULL,
    package_id INTEGER,
    book_package_id INTEGER,
    mi_package_id INTEGER,
    popularity INTEGER NOT NULL DEFAULT 0,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    android_only BOOLEAN DEFAULT FALSE,
    PRIMARY KEY (ID),
    FOREIGN KEY(package_id) REFERENCES eg_%s_exam_package_wl_client(ID),
    FOREIGN KEY(book_package_id) REFERENCES eg_book_details(ID),
    FOREIGN KEY(mi_package_id) REFERENCES eg_personal_interview_packages(ID)
);
'''

eg_offer_package_map = '''
CREATE TABLE eg_%s_offer_package_map (
    ID SERIAL,
    offer_id INTEGER NOT NULL,
    package_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(offer_id) REFERENCES eg_%s_offers(ID),
    FOREIGN KEY(package_id) REFERENCES eg_%s_exam_package_wl_client(ID)
);
'''

################################################################################################################

'''
Notification is an activity that is defined by "event" & "audience".
It means whenever an event occurs, it has to propogate to an audience. That is a notification.
This is why you will find that the table has UNIQUE constraint on 2 columns: "event_name" & "audience_name"

Shortcodes are escape sequences, that will later be replaced by its actual value. This give the flexibility to
create notification message in admin panel using them.

Column description:
    • event_name
        Event for which the notification exists. Following events are currently defined:
            • USER_SIGNUP
            • PACK_PURCHASE

    • audience_name
        Audience for which the notification exists. Following audience are currently defined:
            • USER
            • COMPANY_ADMIN
            • AFFILIATE
            • EDUGORILLA

    • allowed_shortcodes
        The shortcodes available to the messages associated with this notification

    • enabled
        Notification can be set inactive, in which case no message will forwarded

    • description
        It stores list of description and friendly event name
        [description, event_name]

The shortcodes codes are extensively documented in: utils/auto_update/autoUpdateNotifications.py
Also whenever, new shortcodes are added, please update their friendly name in `static/js/admin/notifications/add_message.js`. This makes it easy to add short-codes for the end-user, by just clicking on buttons.
'''
eg_notifications = '''
CREATE TABLE eg_notifications(
    ID SERIAL,
    event_name VARCHAR(24) NOT NULL,
    audience_name VARCHAR(15) NOT NULL,
    allowed_shortcodes TEXT NOT NULL,
    description TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY(ID),
    UNIQUE(event_name, audience_name)
);
'''

'''
Actual message associated with notification.
There can be multiple messages associated with a notification. But only 1 should be active at any point.
And whenever the associated event is triggered, active message is sent to the target audience.
The ability to keep multiple messages for a notification is in favor of the fact that a user may want to keep
messages for historical purpose, with only 1 enabled at a time.

Column description:
    • subject
        Subject of the mail

    • message
        Message body of the mail

    • enabled
        Whether the current message is active for the notification
'''
eg_notification_messages = '''
CREATE TABLE eg_notification_messages (
    ID SERIAL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    json_design TEXT,
    notification_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (notification_id) REFERENCES eg_notifications(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

################################################################################################################
# Whitelabel clients


'''
Column Details
    • api_key                   : For request authentication
    • domain                    : Allowed originating domain for request. This is directly used for host authentication (don't use 'www' in the name)
    • fqdn                      : Fully qualified domain name, that will be sent to external webhooks for redirection
                                  So it should have http / https properly set.
                                  Most of the time, https will be changed to http at the level of CDN or Web server.
                                  Hence for safety, it should be explicitly set while signing up the client.
    • cookie_domain             : Domain on which the cookie will be set.
                                  Exclusively setting this becomes useful in cases like SSO, when cookie needs to be accessed / deleted from primary domain
    • payu_exclusive            : Signifies that the client can use his own payu credentials to get the payment.
                                  This option is very limited and exclusive.
    • lead_squared_customer_id  : Lead squared customer id for the client
'''
eg_whitelabel_clients = '''
CREATE TABLE eg_whitelabel_clients (
    ID SERIAL NOT NULL,
    api_key VARCHAR(255) UNIQUE NOT NULL,
    domain VARCHAR(255) UNIQUE NOT NULL,
    fqdn VARCHAR(255) UNIQUE NOT NULL,
    cookie_domain VARCHAR(255),
    payu_exclusive BOOLEAN NOT NULL DEFAULT FALSE,
    ft_allow_clap BOOLEAN NOT NULL DEFAULT FALSE,
    ft_allow_offers BOOLEAN NOT NULL DEFAULT TRUE,
    ft_allow_offline_pay BOOLEAN NOT NULL DEFAULT FALSE,
    ft_allow_sso BOOLEAN NOT NULL DEFAULT FALSE,
    ft_allow_l2_single BOOLEAN NOT NULL DEFAULT FALSE,
    ft_allow_package_l5_test_limit BOOLEAN NOT NULL DEFAULT FALSE,
    show_poweredby BOOLEAN NOT NULL DEFAULT FALSE,
    affiliate_id INTEGER NOT NULL,
    lead_squared_customer_id INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (affiliate_id) REFERENCES eg_global_users(ID)
);
CREATE INDEX ON eg_whitelabel_clients(date_created);
'''

'''
COLUMN DETAILS:
    • auto_load : Signifies that the key will be loaded in the memory or not.

Optional key added in table:
    • logo_android_app
        Used to save the android app logo url which can be utilized for both Instant and Native Android App
    • show_whatsapp_contact
        Used to show whatsapp chat in nav bar instead of standard calling.
    • homepage_template_{template}_json
        This key is used to store the customized JSON of the homepage that we are using in the respective template.
        This key should be deleted on disabling the feature allow homepage customization.
    • header_footer_color_data
        This key is used for saving the background and text color data of header and footer.
        Data will be saved in the array as-
            [
                <header background color>,
                <footer background color>,
                <header text color>,
                <footer text color>
            ]
    • invalid_cr_mail_sent_date
        This meta key stores the last date an email was sent to the client regarding invalid email service provider credentials.
        This key prevents multiple emails from being sent to the client during each portal signup.
        Value will be a date string with format YYYY-MM-DD
    
    • In case of 'Customize Extra Pages' different keys are stores according to pages.
        • url_about_us
            Used to save the URL of about us page.
        • url_contact_us
            Used to save the URL of contact us page.
        • url_disclaimer
            Used to save the URL of disclaimer page.
        • url_terms_and_conditions
            Used to save the URL of terms and conditions page.
        • url_privacy_policy
            Used to save the URL of privacy policy page.
        • url_refund_policy
            Used to save the URL of refund policy page.
        • url_sitemap
            Used to save the URL of sitemap page.
        
        NOTE: In case of HTML, a '.json' file is also generated at the following location:/static/media/wl_client/<client_id + 251994>/custom_html_pages/
        
• homepage_meta_desc:
    This key holds the meta description of homepage.
• support_time
    This key holds support time in UTC.

• allowed_languages
    The idea of this key is to store languages for the footer.

• certificate_data:
    This key holds custom certificate structure data
    [
        {
            "certificate_id": <int>,
            "certificate_name": <string>,
            "fields_structure": encoded_list,
            "default_certificate": <bool>,
            "certificate_image_path": <string>,
        }
    ]

• android_testing_email_ids:
    This key holds the email Ids of the testing users which are to be used for testing from android side.
    [<email_id1>, <email_id2>, <email_id3>, ...]

'''

eg_whitelabel_client_meta = '''
CREATE TABLE eg_whitelabel_client_meta (
    ID SERIAL NOT NULL,
    client_id INTEGER NOT NULL,
    meta_key VARCHAR(25) NOT NULL,
    meta_value TEXT NOT NULL,
    auto_load BOOLEAN,
    PRIMARY KEY (ID),
    FOREIGN KEY (client_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(client_id, meta_key)
);
CREATE INDEX ON eg_whitelabel_client_meta(client_id);
CREATE INDEX ON eg_whitelabel_client_meta(meta_key);
'''

'''
The main idea for the table below is to keep those client related information that qualify below criteria:
    1. Doesn't need to be present in memory all the time
       As per current design all the data present in table "eg_whitelabel_client_meta" will be present in memory to avoid doing a database call during page load.
       But there is also a need to store other information of client that can be retrieved at runtime and doesn't need to be in memory all the time.
       To create a blance for this, we have the current table "eg_whitelabel_client_features"

    2. No need to be defined uniformly for all clients
       One of the design issues posed by table "eg_whitelabel_client_meta" is that meta keys have to be uniformly defined for all clients.
       This also leads to getting lots of "meta_keys" getting created for not so important features.

Currently below are the defined feature keys:
    • pg_no_razorpay
        Payment gateway (pg) no razorpay
        Idea:
            Presence of this key in this table would prevent the gateway from showing in app & website.
            Value of this key is of no importance.

    • pg_no_paytm
        Payment gateway (pg) no paytm
        Idea:
            Presence of this key in this table would prevent the gateway from showing in app & website.
            Value of this key is of no importance.

    • ft_disallow_test_reattempt
        Feature (ft) disallow test reattempt
        Idea:
            Presence of this key in this table would prevent the user to give a test multiple times.
            Value of this key is of no importance.

    • ft_allow_coupon_menu
        Feature (ft) allow coupon menu
        Idea:
            Presence of this key in this table would allow to show discount coupon menu link in sidebar menu.
            Value of this key is of no importance.

    • ft_allow_runtime_revenue_sharing
        Idea:
            Presence of this key in table would enable the runtime settlement of revenue with the client.
            Revenue share of the client, is calculated from their relationship model present in table "eg_affiliate_client_revenue_relationship"

    • ft_allow_customize_extra_pages
        Idea:
            Presence of this key in table would enable the client to customize about us and contact us pages for their website.

    • ft_allow_test_report_pdf
        Idea:
            Presence of this key in table would enable the client to download pdf of test reports.

    • ft_custom_razorpay
        Idea:
            Presence of this key in table would enable custom razrpay payment gateway. meta_value od this key contains json string with 2 keys.
            DS of the json would be like:
            ft_custom_razorpay = {
                'razorpay_api_key': 'XXXXXXXXXXX',
                'razorpay_api_secret': 'XXXXXXXXXXX'
            }
    
    • ft_allow_online_tests
        Idea:
            Presence of this key in table would enable the client access New Level 0.

    • ft_homepage_exam_vertical_data
        Idea:
            Presence of this key in table would allow to show all level at homepage in vertical view.
    
    • ft_show_in_review_tests
        Idea:
            Presence of this key in table would enable the client to show both 'In Review' & 'Published' tests in the site.

    • ft_hide_packages
        Idea:
            Presence of this key in table hides the packages for clients.

    • ft_test_security_mechanisms
        Idea:
            Presence of this key in table would enable the submit warning popup while student try to escape from test.

    • ft_show_quizes
        Idea:
            Presence of this key in table would enable the client to show Quizes.

    • ft_dynamic_test_creation
        Idea:
            Presence of this key in table would enable the client to access dynamic test creation.

    • ft_show_news_and_current_affairs
        Idea:
            Presence of this key in table would enable the client to show News and Current Affairs.

    • ft_upcoming_revenue_sharing
        Idea:
            Presence of this key in table would enable the cap limit of runtime settlement of revenue with the client.
            Value of this key is 
            {
                'cap_limit' : <float>                                  # Asked cap limit value
                'cap_limit_revenew_model' : <dictionary>               # Revenue model after cap limit exceeded
                'cap_limit_type' : <string>                            # Possible values: "transaction_count", "transaction_amount", "cap_limit_date" 
            }
            "cap_limit_type" key documentation: The idea of the value of this key are documented below:
                • transaction_count : cap limit based on Client's Total Transaction Count
                • transaction_amount : cap limit based on Client's Total Transaction Amount
                • cap_limit_date : Cap limit based on a particular expiry date and Upcoming revenue will be applied at the end of that given date. The date-time string will save in the format of "%Y-%m-%d %H:%M:%S %z", for example, '2021-7-10 23:59:59 +0530'

    • ft_hide_android_paid_tests
        Idea:
            Presence of this key in table would hide the paid tests that are shown in Android app. This is done as a temporary solution
            to bypass Android Payment Policy Violation issues raised by Google, until we fully implement Google Play In-App billing method

    • ft_allow_live_classes
        Idea:
            Presence of this key in table would enable the live classes features. Its meta value, decides how many active schedules can exist in the table "eg_zoom_scheduled_live_classes" for a client.
            If user tries to schedule live classes more than its value, an error will be shown requesting the user to get the quota increased.

    • ft_allow_live_class_recording
        Idea:
            Presence of this key in table would enable the recording of live classes that is enabled by feature key "ft_allow_live_classes".

    • ft_login_signup_img_path
        Idea:
            It is used to store the location login/signup image added by the client.

    • ft_update_sitemap
        Idea:
            Presence of this key in this table would allow to create & update sitemap of the wl_client.
            This key is added to table when client Import or Unsubscribe exams from wl_admin panel.

    • ft_disable_signup
        Idea:
            Presence of this key in this table would allow client to enable or disable signup option at their portal.

    • ft_allow_no_min_value_discount
        Idea:
            Presence of this key in this table would allow client to enable or disable signup option at their portal.

    • ft_disable_testseries
        Idea:
            Presence of this key in this table would allow client to diable testseries content at their portal.

    • ft_paid_zoom_account_live_class
        Structure:
            {"max_participants_allowed" : number_of_live_classes_allowed}
        Idea:
            Presence of this key in this table would make it mandatory to conduct live classes of client with only paid account.
            Also the meta value of this key holds the key value pair of max participants allowed and number of live classes allowed against it for the client.
            Based on its meta-value the right paid account will be picked up from the table "eg_zoom_accounts_pool" as per its column "max_participants".

    • ft_exam_calendar
        Idea:
            Presence of this key in this table would allow client to  enable or disable the exam calendar at portal.

    • ft_allow_video_course
        Idea:
            Presence of this key in this table would allow client to enable or disable video course feature.
            The value will be an encoded list of video course IDs for duplication to clients, or an empty list if no course IDs are provided.
            Sample DS:
                [Video Course ID 1, Video Course ID 2, Video Course ID 3, .......]

    • ft_allow_e_library
        Idea:
            Presence of this key in this table would allow client to enable or disable E-Library feature.
            The value will be an encoded list of E-Library IDs for duplication to clients, or an empty list if no course IDs are provided.
            Sample DS:
                [E-Library ID 1, E-Library ID 2, E-Library ID 3, .......]

    • ft_allow_download_ebooks
        Idea:
            Presence of this key in this table would allow to download ebooks in the portal.

    • daily_news_preference
        The idea of this key is to save client preference to show daily news content.
        values are:
        0 : Show priviledge client's content
        1 : Show client's content
        2 : Show both

    • current_affair_preference
        The idea of this key is to save client preference to show current affair content in client portal.
        values are:
        0 : Show priviledge client's content
        1 : Show client's content
        2 : Show both
    
    • show_client_owned_content_quiz
        Presence of this key will show quizes generated from client's own content in client portal.
        If the key is not present, quizes generated from privileged client's content will be shown in the client's portal.
        
    • ft_allow_global_ranking
        Idea:
            Presence of this key in this table would allow client to show global ranking of their users.

    • ft_allow_sms_provider
        Idea:
            Presence of this key in this table enables SMS service provider feature to the client
    
    • sms_cred_and_templates
        Idea:
            This key stores SMS service provider credentials for the clients who has this service enabled.

    • ft_allow_erp
        It stores the configs related to ERP feature
        {
            'base_url': <string>,
            'api_auth_token': <string>
        }

    • ft_allow_international_currency
        Idea:
            Presence of this key in this table allow client to support currency other than INR
        Values:
            It represents currency id which is integrated for the client
            Absence of this key represents clients that support INR
            Currency json is stored in "eg_general_configurations_data" with meta key "supported_currency_mapping"

    • ft_ios_google_login
        Google social login credentials for iOS app. Idea is similar to that of meta key "social_login_google_cl_id"
        kept in table "eg_whitelabel_client_meta", but for python app server memory efficiency reasons kept in this table.
        Get the client id from Google Cloud Console.
        e.g. client_id: 178888265475-j5cr2jhjuafd6fm3tv4hfurhjk7959ak.apps.googleusercontent.com
        Then, the value of key "ft_ios_google_login" to save in DB will be- 178888265475-j5cr2jhjuafd6fm3tv4hfurhjk7959ak

    • ft_ios_app_created
        Presence of this key will imply that client has an iOS app created.
        The idea of this key is to show that IOS app is integrated for the client.
        Values:
            {
                'app_id': 'XXXXXXXXXXX',
                'ios_main_app_url': 'XXXXXXXXXXX',
            }

    • ft_custom_paypal_json
        Idea:
            Presence of this key represents that paypal gateway is enabled for the client.
        Values:
            It stores paypal crenentials
            {
                'client_id': 'XXXXXXXXXXX',
                'client_secret': 'XXXXXXXXXXX',
                'webhook_id': 'XXXXXXXXXX'
            }

    • ft_allow_package 
        Idea:
            Presence of this key represents that the mentioned packages are enabled on the client's portal.
            Absence of this key represents that the default packages(L0, Mega etc.) are enabled on the client's portal.
        Values:
            It stores a json with structure 
            {
                'allowed_packages': <List>,                         It will store the package code which are mentioned below
                'allow_only_owned_packs': True/False,               True means only allowed packages
                'excluded_packages': <List>,                        It will store all excluded packages ids.
                'custom_packages': <List>                           It will store custom packages ids.
            }
            Package codes :
                '1' : all_l0_packages,
                '2' : mega_packages,
                '3' : all_l2_packages,
                '4' : premium_packages,
                '5' : all_l2_packages_with_180_days_vlidity,
                '6' : all_l2_packages_with_365_days_vlidity,
                '7' : packages_with_180_and_90_days_vlidity,
                '8' : np_6_month_package_range,
                '9' : all_365_days_packages,
                '10' : all_l3_packages
                
    • ft_stripe_enabled
        Presence of this key represents that stripe payment gateway is enabled for the client.

    • ft_allow_multi_res_video
        Idea:
            Presence of this key establishes the multi resolution conversion (currently into 240p, 360p, 480p and 720p) of the videos being enabled for the client.
    
    • ft_allow_bulk_signup
        Idea:
            Presence of this key in this table represents that the bulk signup feature is enabled for the clients.
    
    • ft_allow_sub_admin_access
        Idea:
            Presence of this key in this table represents that the client can give the sub-admin access to other users.
        Value:
            It stores a number which represents that how many times client can update the access level.
    
    .ft_allow_app_theme_customisation
        Presence of this key represents that app theme customisation is enabled for the client.

    • client_type
        It stores the type of organization
        values are:
        1 : Client type is 'Institute'
        2 : Client type is 'School'
    
    • signup_form_fields
        Presence of this key represents that customised signup fields are available for rendering.
        [
            ["full_name","Full Name","text",true],
            ["email","Email address","text",true],
            ["phone","Phone Number","text",true],
            ["password","Password","text",true],
            [custom_fields1, <string>, <string>, <string>],
            .
            .
            .
            [custom_field(n), <string>, <string>, <string>]
        ]

    • ft_allow_signup_customisation
        Presence of this key represents that signup form customisation is enabled for the client.

    • ft_custom_phonepe_json
        Presence of this key represents that phonepe is enabled for the clients.
        {
            "merchant_id": <string>,
            "key_index": <int>,
            "salt_key": <string>
        }
    
    • ft_allow_affiliated_dashboard
        Presence of this key represents that affiliated dashboard feature is enabled for the client and value of this key
        respresents the total number of affiliated dashboards allowed to assign.
    
    • ft_allow_youtube_livestreaming
        Presence of this key represnts that YouTube Live Stream is Enabled for the clients.
        This feature will be accessible exclusively to clients who have already enabled 'ft_allow_live_classes'.

    • ft_allow_homepage_customization
        Idea:
            Presence of this key represents that client has purchased any template or template and customization feature may have ability to customize the template on the basis of second index of the array.
        Value:
            ["active_template_number", [purchased_templates_list], true (if customisation is purchased)]
        NOTE: Delete the keys 'homepage_template_{template}_json' on disabling this feature.
    • ft_reduce_min_base_price_to_10
        Presence of this key represents that client has minimum base price to 10.
        This feature will be accessible exclusively to clients who have already enabled 'ft_reduce_min_base_price_to_10'.
    
    • ft_allow_certificate_generation
        Presence of this key represents that certificate generate feature is ebnabled for a client.
    
    • ft_active_creator_mode
        Presence of this key is used to on creater mode, which will replace content "Exam" with "Course" in the portal.

    • ft_hide_homepage_stats
        Presence of this key represents that the client has decided to hide the homepage stats section in theme 1.
    
    • otp_delivery_method
        Presence of this key is used to determine which service provider is configured in the client portal for sending OTP.
        Values: 
        1 : SMS OTP with custom service provider
        2 : Email OTP with custom service provider
        3 : Bypass OTP
        4 : SMS OTP with EduGorilla service provider
        5 : Email OTP with EduGorilla service provider
    
    • ft_allow_test_report_delay
        Presence of this key is used to store the delay time of test report of students.

    • ft_disable_portal
         The presence of this key indicates that the portal is disabled.
    
    • ft_allow_chatgpt 
         The presence of this key indicates that the chatgpt is enable.
    
'''
eg_whitelabel_client_features = '''
CREATE TABLE eg_whitelabel_client_features (
    ID SERIAL NOT NULL,
    client_id INTEGER NOT NULL,
    meta_key VARCHAR(32) NOT NULL,
    meta_value TEXT NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (client_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(client_id, meta_key)
);
CREATE INDEX ON eg_whitelabel_client_features(meta_key);
'''


'''
This is meant for following global users. As of now following kinds of users exist in global user dashboards:
    1. Only analytics view access meant for extrenal team usage / or for access of EduGorilla based analytics that are currently shown
       in Global User (there is a separate section for EduGorilla B2C analytics in Global user dashboard)
       user level: 8

    2. Ground Sales Reprsentative
        These are people for sales, to whom whitelabel clients are assigned.
        user level: 7

    3. Sales team managers who can update whitelabel client details, assign representative to whitelabel clients and
       have most of the views associated with it visible to them
       user level: 6

    4. Super Admins (above whitelabel admins)
       user level: 0

    5. Support Team Members who can update whitelabel client details, assign representative to whitelabel clients and
       have most of the views associated with it visible to them
       user level: 3
'''
eg_global_users = '''
CREATE TABLE eg_global_users (
    ID SERIAL NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    user_pass VARCHAR(255) NOT NULL,
    user_email VARCHAR(255) UNIQUE NOT NULL,
    user_phone VARCHAR(10) UNIQUE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    access_level NUMERIC(1) NOT NULL DEFAULT 9,
    origin_wl_id INTEGET NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
This table holds the mapping for the representative assigned to whitelabel clients.
Eventually this would help to track/manage the sales target achieved by the representative through the sales of whitelabel client.

Note: We keep a UNIQUE conraint on "origin_wl_id" because 1 whitelabel client can have only 1 representative.
      However 1 representative can be assigned to multiple whitelabel clients.
'''
eg_global_user_assigned_clients = '''
CREATE TABLE eg_global_user_assigned_clients (
    ID SERIAL NOT NULL,
    global_user_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL UNIQUE,
    PRIMARY KEY (ID),
    FOREIGN KEY (global_user_id) REFERENCES eg_global_users(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
This table holds the mapping for the customer success representative assigned to whitelabel clients.
Eventually this would help to track/manage the GMV target achieved by the representative through whitelabel client.

Note: We keep a UNIQUE conraint on "origin_wl_id" because 1 whitelabel client can have only 1 customer success representative.
      However 1 representative can be assigned to multiple whitelabel clients.
'''
eg_global_user_customer_success_representative_assigned_clients = '''
CREATE TABLE eg_global_user_customer_success_representative_assigned_clients (
    ID SERIAL NOT NULL,
    global_user_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL UNIQUE,
    PRIMARY KEY (ID),
    FOREIGN KEY (global_user_id) REFERENCES eg_global_users(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
1. Below table is to capture the target set for each of the sales team member. We explicitly choosen to store the
   day-wise target into the column "target_day" to simplify the comparisons including the fact the values will scale
   automatically in the query and front-end UI to show sales person performance without any extra logic.
   Therefore even though we can make a UI where managers can assign monthly targets, but internally we will store it as
   a day based target only.

2. There is another concept associated with the table, and that is for "Recurring Sales" and "New Client Sales".
   This allows the sales team to break their targets into the existing allotted clients and newly created client.

3. We have kept a very high precision (30 decimal places) for "target_day_revenue_goal" becasue normally we take
   a montly target value from the Sales team managers and then approximate it to a day-wise value leading to loss of some precision.
   We bring down the target value for a day unit, to allowe automatically scaling of values when asked for analytics, at the DB level itself.
   Hence we need to have a high precision so that original values are obtained to their very near values.
'''
eg_global_user_sales_target = '''
CREATE TABLE eg_global_user_sales_target (
    ID SERIAL NOT NULL,
    global_user_id INTEGER NOT NULL,
    target_day TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    target_day_revenue_goal NUMERIC(40, 30) NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (global_user_id) REFERENCES eg_global_users(ID),
    UNIQUE(global_user_id, target_day)
);
'''

eg_global_user_meta = '''
CREATE TABLE eg_global_user_meta (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    meta_key VARCHAR(25) NOT NULL,
    meta_value TEXT NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_global_users(ID),
    UNIQUE(user_id, meta_key)
);
'''

eg_global_login_session = '''
CREATE TABLE eg_global_login_session (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    access_level NUMERIC(1) NOT NULL,
    token VARCHAR(255) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_global_users(ID)
);
'''

'''
Below mentioned table is used to store the client's details for post sales
Important column notes:
    • lead_squared_id
        Store the lead id of lead squared portal
    • deal_data
        Store the JSON string where we store the list of all enabled add-ons
        DS: {
                "sold_products": {
                    "<product_id>": {
                        "price": <product_deal_amount>,
                        "units": <product_units>,
                        "is_delivered": <is_delivered | 'false' by defult and updated to 'true' if the product is marked delivered by the support team>,
                        "remarks": <remarks | Remaks entered by the support team>,
                    },
                    .....
                }
                "selected_plan_name": <selected_plan_name>,
                "zero_cut_amount": <zero_cut_amount>,
                "zero_cut_transactions": <zero_cut_transactions>,
                "selected_plan_actual_price": <selected_plan_actual_price>,
                "discount_study_notes": <discount_study_notes>
                .....
            }
    • total_deal_amount
        Store the total deal amount that we will received from the client
    • total_gst
        Store the total GST amount that we will received from the client
    • gst_exclusive_amount
        Store the total amount excluding GST
    • due_date_validity
        Stores the total number of days within which we must receive all pending payments for a deal.
        This information is used to determine the deadline by which the pending amount must be settled.
        This column plays a vital role in managing the payment schedule for deals.
        By specifying the number of days in this column, the system can calculate the deadline for receiving pending payments and ensure timely settlement.
    • is_app_delivered
        Store the app delivery status.
        NULL: App isn't sold.
        FALSE: App isn't delivered.
        TRUE: App is delivered.
    • is_website_delivered
        Store the website delivery status.
        NULL: Website isn't sold.
        FALSE: Website isn't delivered.
        TRUE: Website is delivered.
    • is_notes_delivered
        Store the notes delivery status.
        NULL: Notes aren't sold.
        FALSE: Notes aren't delivered.
        TRUE: Notes are delivered.
'''
eg_client_deals_for_post_sales = '''
CREATE TABLE eg_client_deals_for_post_sales (
    ID SERIAL NOT NULL,
    lead_squared_id INTEGER NOT NULL,
    deal_data TEXT,
    total_deal_amount NUMERIC(10, 2) NOT NULL,
    total_gst NUMERIC(10, 2) NOT NULL,
    gst_exclusive_amount NUMERIC(10, 2) NOT NULL;
    due_date_validity INTEGER NOT NULL,
    is_app_delivered BOOLEAN,
    is_website_delivered BOOLEAN,
    is_notes_delivered BOOLEAN,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID)
);
'''

'''
Important column notes:
    • global_user_raised_by
        Store the user ID who created the payment link
    • email_id
        Store the email where we send the payment link
    • mobile
        Store the mobile number where we send the payment link
    • payment_mode
        Store the payment mode via client pay the amount
            1. bank_account
            2. razor
            3. vpa
        Note: This column will be updated via webhook
    • gateway_id
        Store the id of the transaction that we received after creating the payment link, bank account or vpa
        Note: This column will be updated via webhook
    • is_paid
        Store the status of whether we received the amount or not.
        Note: This column will be updated via webhook
    • payment_received_date
        Store the date when the payment is received
        Note: This column will be updated via webhook
    • total_gst
        Store the total GST amount that we received from the client per transaction
    • gst_exclusive_amount
        Store the total amount excluding GST received from the client per transaction
    • bda_sales_amount
        Store the amount that counts as sales done by BDA
'''
eg_client_post_sales_transactions = '''
CREATE TABLE eg_client_post_sales_transactions (
    ID SERIAL NOT NULL,
    client_deal_id INTEGER NOT NULL,
    global_user_raised_by INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    email_id VARCHAR(255) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    amount_received NUMERIC(10, 2) NOT NULL,
    all_payment_mode_details TEXT NOT NULL,
    txn_id VARCHAR(255) UNIQUE NOT NULL,
    payment_mode VARCHAR(20),
    gateway_id VARCHAR(255) UNIQUE,
    is_paid BOOLEAN,
    total_gst NUMERIC(10, 2) NOT NULL,
    gst_exclusive_amount NUMERIC(10, 2) NOT NULL,
    bda_sales_amount NUMERIC(10, 2),
    payment_received_date TIMESTAMP WITH TIME ZONE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (client_deal_id) REFERENCES eg_client_deals_for_post_sales(ID),
    FOREIGN KEY (global_user_raised_by) REFERENCES eg_global_users(ID)
);
'''

'''
For capturing offline payments like COD, PayTM wallet
  • txnid        : Local transaction id for edugorilla shared to users
  • amount       : Final amount with or withou using coupon
  • coupon_id    : Can be NULL if you don't use any coupon
  • status       : Staus of the offline Payment
                    0 - Pending
                    1 - Dispatched
                    2 - Confirmed
                    3 - Canceled
  • pay_type     : Type of offline payment like COD or PayTM wallet
  • full_address : Address of the buyer
  • erpsf_id     : This column holds the ID of eg_school_fee table
'''
eg_offline_payment_session = '''
CREATE TABLE eg_%s_offline_payment_session (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    coupon_id INTEGER,
    package_id INTEGER,
    txnid VARCHAR(255) UNIQUE NOT NULL,
    amount NUMERIC(8, 2) NOT NULL,
    status NUMERIC(1) NOT NULL,
    pay_type VARCHAR(5) NOT NULL,
    full_address TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    erpsf_id INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (coupon_id) REFERENCES eg_%s_coupons(ID),
    FOREIGN KEY (package_id) REFERENCES eg_exam_packages(ID),
    FOREIGN KEY (erpsf_id) REFERENCES eg_school_fees(ID)
);
'''

'''
For storing current news data
   • title          : current news title
   • content        : current news content
   • image          : current news image
   • date_created   : current news creation date
   • origin_wl_id   : Client ID of the domain in which daily news is craeted. Client will be the owner of daily news
'''
eg_current_news = '''
CREATE TABLE eg_current_news (
    ID SERIAL NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    image TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Storing the current news categories
    • categoty: name of the current news catagory
'''
eg_current_news_categories = '''
CREATE TABLE eg_current_news_categories (
    ID SERIAL NOT NULL,
    category VARCHAR(32) NOT NULL,
    PRIMARY KEY(ID)
);
'''

'''
For storing the current news meta data
    • full_artile_source: source of the news
                          ex: {'name':'', 'link':''}
    • origin_source   : how we added this current news. If you insert it from wl_admin panel then it will me manual or that current news coppied from any site automatically then it will be the short form of that site.
'''
eg_current_news_meta = '''
CREATE TABLE eg_current_news_meta (
    ID INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    full_article_source JSON,
    origin_source VARCHAR(10),
    origin_wl_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(ID) REFERENCES eg_current_news(ID),
    FOREIGN KEY(category_id) REFERENCES eg_current_news_categories(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Mapping between the news and current affairs
'''
eg_current_news_l0_id_map = '''
CREATE TABLE eg_current_news_l0_id_map (
    ID SERIAL NOT NULL,
    current_news_id INTEGER NOT NULL,
    l0_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(current_news_id) REFERENCES eg_current_news(ID),
    FOREIGN KEY(l0_id) REFERENCES eg_exams(ID)
);
'''

'''
This stores record of current affairs
  • title_1           : English title of current affiar
  • title_2           : Hindi title of current affiar
  • content_1         : hindi description of current affair in html format
  • content_2         : hindi description of current affair in html format
  • target_date       : Date of current affairs to launch
  • origin_source   : how we added this current affair. If you insert it from wl_admin panel then it will me manual or theat current affair coppied from any site automatically then it will be the short form of that site.
'''
eg_current_affairs = '''
CREATE TABLE eg_current_affairs (
    ID SERIAL NOT NULL,
    title_1 VARCHAR(255),
    title_2 VARCHAR(255),
    content_1 TEXT,
    content_1 TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    target_date DATE NOT NULL,
    origin_source VARCHAR(13),
    origin_wl_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE(origin_wl_id, target_date)
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Stores each portal's meta like total_tests, total_exams, total_questions_attempted e.t.c which are updated daily
The keys cannot be repeated for a give "origin_wl_id" and currently reserved ones are listed below:
    • total_tests                           : {
                                                Current Affairs: current affairs count
                                                Mock Test: mock test count
                                                Practice Test: practice test count
                                                Previous Year Paper: previous year paper count
                                                Sectional Test: sectional test count
                                                Topic-Wise Test: topic wise test count
                                              }
    • total_quizes_count                    : quizes count
    • total_exams                           : L2 count
    • total_question_attempted              : Total count of questions derived from eg_tests and eg_user_report table
    • trending_l2s                          : Top 10 L2s with name, attempted no and image derived from eg_user_report
    • analytics_free_test_attempted_x_days  : Store data for which the free_test_attempted graph will be drawn in wl_admin_homepage for x number of days.
                                              Value of "x" can be [1, 3, 7, 14, 30, 60, 90, 180, 365] and according to these values "analytics_free_test_attempted_x_days" will have following variations
                                                • analytics_free_test_attempted_1_days
                                                • analytics_free_test_attempted_3_days
                                                • analytics_free_test_attempted_7_days
                                                • analytics_free_test_attempted_14_days
                                                • analytics_free_test_attempted_30_days
                                                • analytics_free_test_attempted_60_days
                                                • analytics_free_test_attempted_90_days
                                                • analytics_free_test_attempted_180_days
                                                • analytics_free_test_attempted_365_days

    • analytics_user_test_attempted_x_days  : Store data for which the user_test_attempted graph will be drawn in wl_admin_homepage for x number of days.
                                              Value of "x" can be [1, 3, 7, 14, 30, 60, 90, 180, 365] and according to these values "analytics_user_test_attempted_x_days" will have following variations
                                                • analytics_free_test_attempted_1_days
                                                • analytics_user_test_attempted_3_days
                                                • analytics_user_test_attempted_7_days
                                                • analytics_user_test_attempted_14_days
                                                • analytics_user_test_attempted_30_days
                                                • analytics_user_test_attempted_60_days
                                                • analytics_user_test_attempted_90_days
                                                • analytics_user_test_attempted_180_days
                                                • analytics_user_test_attempted_365_days
    
    • analytics_free_ebook_reading_x_days : Store data for which the ebook_reading graph will be drawn in wl_admin_homepage for x number of days.
                                            Value of "x" can be [1, 3, 7, 14, 30, 60, 90, 180, 365] and according to these values "analytics_free_ebook_reading_x_days" will have following variations
                                                • analytics_free_ebook_reading_1_days
                                                • analytics_free_ebook_reading_3_days
                                                • analytics_free_ebook_reading_7_days
                                                • analytics_free_ebook_reading_14_days
                                                • analytics_free_ebook_reading_30_days
                                                • analytics_free_ebook_reading_60_days
                                                • analytics_free_ebook_reading_90_days
                                                • analytics_free_ebook_reading_180_days
                                                • analytics_free_ebook_reading_365_days
    
    
    • analytics_free_video_play_x_days : Store data for which the video_play graph will be drawn in wl_admin_homepage for x number of days.
                                         Value of "x" can be [1, 3, 7, 14, 30, 60, 90, 180, 365] and according to these values "analytics_free_video_play_x_days" will have following variations
                                                • analytics_free_video_play_1_days
                                                • analytics_free_video_play_3_days
                                                • analytics_free_video_play_7_days
                                                • analytics_free_video_play_14_days
                                                • analytics_free_video_play_30_days
                                                • analytics_free_video_play_60_days
                                                • analytics_free_video_play_90_days
                                                • analytics_free_video_play_180_days
                                                • analytics_free_video_play_365_days
    
    • analytics_free_attended_live_class_x_days : Store data for which the attended_live_class graph will be drawn in wl_admin_homepage for x number of days.
                                                  Value of "x" can be [1, 3, 7, 14, 30, 60, 90, 180, 365] and according to these values "analytics_free_attended_live_class_x_days" will have following variations
                                                • analytics_free_attended_live_class_1_days
                                                • analytics_free_attended_live_class_3_days
                                                • analytics_free_attended_live_class_7_days
                                                • analytics_free_attended_live_class_14_days
                                                • analytics_free_attended_live_class_30_days
                                                • analytics_free_attended_live_class_60_days
                                                • analytics_free_attended_live_class_90_days
                                                • analytics_free_attended_live_class_180_days
                                                • analytics_free_attended_live_class_365_days

    • last_update_date: UTC time when the current row was last updated. Its used so that later we can verify whether all the rows are getting updated by the user attempted test update utility.

    • check_duplicate_que_proc_count : It store count of running processes for check duplicate question by test
    • duplicate_current_affairs_secret_key : It stores the secret key for duplicate current affairs

    • total_users_count
      This key stores the total number of users for each client, excluding additional default accounts. 
        
'''
eg_cached_data_per_portal = '''
CREATE TABLE eg_cached_data_per_portal (
    ID SERIAL NOT NULL,
    key_name VARCHAR(64) NOT NULL,
    key_value TEXT NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(key_name, origin_wl_id)
);
CREATE INDEX ON eg_cached_data_per_portal(key_name);
CREATE INDEX ON eg_cached_data_per_portal(origin_wl_id);
'''

'''
The record of this table is already known for sure as we know the account email for which the developer account is linked to.
Column definitions:
    • acc_email                     : google play developer accont email
'''
eg_googleplay_dev_accounts = '''
CREATE TABLE eg_googleplay_dev_accounts (
    ID SERIAL NOT NULL,
    acc_email VARCHAR(50) NOT NULL,
    PRIMARY KEY(ID)
);
'''

'''
Table to be populated as captured by the script by android-automation-tools  as a csv file
'''
eg_android_app_metrics = '''
CREATE TABLE eg_android_app_metrics (
    ID SERIAL NOT NULL,
    package_name TEXT NOT NULL,
    active_installs VARCHAR(32) NOT NULL,
    new_google_play_rating VARCHAR(32) NOT NULL, 
    status VARCHAR(32) NOT NULL,
    version_name VARCHAR(255) NOT NULL,
    version_code VARCHAR(255) NOT NULL,
    publishing_account VARCHAR(255),
    last_update TIMESTAMP WITH TIME ZONE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (package_name)
);
'''

'''
This table is used for saving version code, version name and version feature for the app version whose force update needs to be sent.
Column definitions:
    • ID is the primary key
    • version_code it is a numerical version code used in android to distinguish between the app versions
    • version_name is the name with which the app is identified can be or alphanumerical type currently it is in the form of 01.01.132
    • version_feature contains features unique to the app with forced update.
    • is_single_app is used to determine whether the version code belongs to single app or not
'''
eg_app_force_update_version_detail = '''
CREATE TABLE eg_android_force_update_version_detail (
    ID SERIAL NOT NULL,
    version_code NUMERIC(4) NOT NULL,
    version_name VARCHAR(15) NOT NULL,
    version_feature TEXT NOT NULL,
    is_single_app BOOLEAN DEFAULT FALSE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC'),
    PRIMARY KEY(ID)
);
'''

'''
This table is populated by either fetching data from google play console when android_app_analytics tables are populated
or when payment or signup is done on the new app and the record of that app is not present in this table.

Column definitions:
    • google_dev_account_id         : FOREIGN KEY     : Reference to eg_googleplay_dev_accounts. 
                                      NULL CONSTRAINT : Allow it to update data from the request header where google play developer account email can not be known.
                                                        Its value will be updated when the entry for the same package will be created in android_app_analytics tables
    • package_name                  : Name of android app package
    • pack_type                     : Type of the android app packages. This column will be updated manually and is needed by 
                                      android automation project to push updates to app, as the codes are different for each package type.
    • origin_wl_id                  : The whitelabel client id who owns android app packages.
                                      NULL CONSTRAINT : Allow it to update data from the google play console for which the origin_wl_id cannot be known.
                                                        Its value will be updated when the entry for the android package will be created in any table which are refrencing 
                                                        the "eg_android_packages" for the package_name.
    • social_signin_credientials    : Google and Facebook credientials in JSON formate and the structure should be this type
                                      {"google_client_id": "", "fb_app_id": "", "fb_app_secret": ""}
    • l2_id                         : FOREIGN KEY     : Reference to eg_exams.
    • active_current_affairs        : This column store the flag whether the current affairs tab should be shown in app or not
‌    • unpublished                   : This column store the flag whether the app is unpublished or not 
Android package are of 3 types:
    • Whitelabel app    : code 0
‌    • L2 App            : code 1
‌    • L3 App            : code 2
'''
eg_android_app_packages = '''
CREATE TABLE eg_android_app_packages (
    ID SERIAL NOT NULL,
    google_dev_account_id INTEGER,
    package_name TEXT UNIQUE NOT NULL,
    origin_wl_id INTEGER,
    l2_id INTEGER,
    package_type NUMERIC(1),
    social_signin_credentials JSONB,
    active_google_billing BOOLEAN NOT NULL DEFAULT FALSE,
    force_update_version_id INTEGER,
    active_current_affairs BOOLEAN NOT NULL DEFAULT TRUE,
    unpublished BOOLEAN,
    PRIMARY KEY(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (google_dev_account_id) REFERENCES eg_googleplay_dev_accounts(ID),
    FOREIGN KEY (force_update_version_id) REFERENCES eg_android_force_update_version_detail(ID)
);
'''

'''
Stores record of app version of each android device.
Version number of each app is obtained from the xda device header.

Column definitions:
    • version_number            : Android app package version number
    • first_use_date            : Date when the app is first use for either install, signup or payment.
'''
eg_android_app_package_versions = '''
CREATE TABLE eg_android_app_package_versions (
    ID SERIAL NOT NULL,
    app_package_id INTEGER NOT NULL,
    version_number INTEGER NOT NULL,
    first_use_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY(ID),
    UNIQUE (app_package_id, version_number),
    FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
);
'''

eg_android_app_exam_packages = '''
CREATE TABLE eg_android_app_exam_packages (
    ID SERIAL NOT NULL,
    package_id VARCHAR(15) NOT NULL,
    price NUMERIC(8, 2),
    android_app_package_id INTEGER NOT NULL,
    exam_package_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE (android_app_package_id, exam_package_id),
    FOREIGN KEY (android_app_package_id) REFERENCES eg_android_app_packages(ID),
    FOREIGN KEY (exam_package_id) REFERENCES eg_exam_packages(ID)
);
'''

'''
Stores record of xda devices
Right now the table will contain only five rows as there are only five possibilities for device_name:
    1.  android             : Android app
    2.  web_desktop         : Desktop Site
    3.  web_mobile          : Mobile Site
    4.  sso                 : Single Sign-On
    5.  unknown_device      : If no device is specified
    6.  ios                 : iPhone App
eg_xda_devices will be populated at the time of its creation. No device will be inserted from anywhere else in the query
so as to avoid any issue occur due to this and also to identify the source of this device.
'''
eg_xda_devices = '''
CREATE TABLE eg_xda_devices (
    ID SERIAL NOT NULL,
    device_name VARCHAR(255) UNIQUE NOT NULL,
    PRIMARY KEY(ID)
);
'''


'''
This is a temporary solution to list transactions happening across all wl_clients and plot a corresponding graph in global user dashboard.
And in this process only the "sale_amount" data gets duplicated and we maintain a refernce of "local_primary_key" of table "eg_payment_transactions"
for that "origin_wl_id" so that later when we need to get back to the actual details, we can easily do so.
Again this table will get updated occassionally with a script at day-end.

Idea of other columns:
    • sale_amount      : Value of the actual package sold
    • client_earning    : Amount that the client earned from the package sale. This is calculated from the revenue relationship we have with the client.
                          Because its not necessary that all clients will have a revenue relationship, hence its allowed to be NULL.
                          As of now these are calculated from a script triggered by cron.
    • edugorilla_earning: Amount that EduGorilla earned from the package sale. This is calculated from the revenue relationship we have with the client.
                          Because its not necessary that all clients will have a revenue relationship, hence its allowed to be NULL.
                          As of now these are calculated from a script triggered by cron.
                          (this value is exclusive of GST)
    • unaccounted_sales : Many time we back-calculate the revenue that could have been earned using the current revenue rekationship of the client.
                          And in this process when the revenue model for the client was base price, and the relationship was not made for a particular package sold back in time,
                          it would result in an unaccounted sale because we cannot calculate how much earning EduGorilla made from it.
    • ts_amount         : The amount paid by user for the Testseries package
    • pi_amount         : The amount paid by user for the Interview package
    • book_amount       : The amount paid by user for the Books
    • vdco_amount       : The amount paid by user for the Video Course
    • ebco_amount       : The amount paid by user for the eBooks
    • lcco_amount       : The amount paid by user for the Live Class Course
    • erpsf_amount      : The amount paid by user for the ERP school fees
    • is_settled        : This key indicates whether the payment for the client has been settled or not. The meaning of the values is explained below:
                            1. True: Payment gateway is Apple, and EduGorilla has received the amount from Apple. The client has also received the amount from EduGorilla.
                            2. False: Payment gateway is Apple, and EduGorilla has received the amount from Apple, but the client has not received the amount from EduGorilla.
                            3. NULL: Payment gateway is not Apple.
'''
all_wl_clients_transactions = '''
CREATE TABLE all_wl_client_payment_transactions (
    ID SERIAL NOT NULL,
    local_primary_key INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    sale_amount NUMERIC(8, 2) NOT NULL,
    client_earning NUMERIC(8, 2),
    edugorilla_earning NUMERIC(8, 2),
    unaccounted_sales NUMERIC(8, 2),
    ts_amount NUMERIC(8, 2),
    pi_amount NUMERIC(8, 2),
    book_amount NUMERIC(8, 2),
    vdco_amount NUMERIC(8, 2),
    ebco_amount NUMERIC(8, 2),
    lcco_amount NUMERIC(8, 2),
    erpsf_amount NUMERIC(8, 2),
    is_settled BOOLEAN,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(local_primary_key, origin_wl_id)  
);
'''

'''
Stores records of Bulk Import
    • origin_wl_id    : whitelabel client id Referenced with eg_whitelabel_clients(ID) 
    • import_type     : Store the import source like (JSON , DOCX etc)
    • import_status   : Store the status in numeric format
                        0 = Pending, 1 = Processing, 2 = Completed, 3 = Error
    • import_date     : Store the timestamp of import time in UTC Format
    • msg             : Store any custom message like error or any other text  
'''
eg_all_imports = '''
CREATE TABLE eg_all_imports (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    import_type VARCHAR(10) NOT NULL,
    import_status NUMERIC(1) NOT NULL,
    import_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    msg TEXT,
    L5_id INTEGER NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY(L5_id) REFERENCES eg_tests(ID)
);
'''

'''
This table stores the tag names associated with exam names in "eg_exams". It has following main columns:
    • display_name
        The display name associated with the tag. This name will be visible to users doing the search
        operations, or to the SEO / Content team when they will be creating / reusing it.
        Hence it has to be user-friendly, and might not end up being search friendly.

    • search_name
        The tag name will be saved in lower case making it more optimal for seraches expressions and indexes.
'''
eg_exams_tag_name = '''
CREATE TABLE eg_exams_tag_name (
    ID SERIAL NOT NULL,
    display_name VARCHAR(50) UNIQUE NOT NULL,
    search_name VARCHAR(50) UNIQUE NOT NULL,
    PRIMARY KEY(ID)
);
'''

'''
Holds mapping between "tag id" & "exam id"
    • tag_id    : tag id Referenced with eg_exams_tag_name(ID) 
    • exam_id   : exam id Referenced with eg_exams(ID) 
'''
eg_exams_tag_name_mapping = '''
CREATE TABLE eg_exams_tag_name_mapping (
    ID SERIAL NOT NULL,
    tag_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(tag_id) REFERENCES eg_exams_tag_name(ID),
    FOREIGN KEY(exam_id) REFERENCES eg_exams(ID),
    UNIQUE(tag_id, exam_id)
);
'''

'''
This table created to store all tags for L3 section. It will be used in l3 tagging
Table have following columns:
    • tag_name_1   : tag name for l3 in english version.
    • tag_name_2   : tag name for l3 in hindi version.

Some L3 tags are
    . Mock Test
    . Sectional Test
    . Topic-Wise Test
    . Previous Year Paper
    . Current Affairs
    . Practice Test
'''
eg_l3_tags = '''
CREATE TABLE eg_l3_tags (
    ID SERIAL NOT NULL,
    tag_name_1 VARCHAR(255) NOT NULL,
    tag_name_2 VARCHAR(255) NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (tag_name)
);
'''

'''
Holds mapping for l3_id and L3 tag to get tags data by L3 id
'''
eg_l3_tag_name_mapping = '''
CREATE TABLE eg_l3_tag_name_mapping (
    ID SERIAL NOT NULL,
    l3_id INTEGER NOT NULL,
    section_tag INTEGER NOT NULL,
    cutoff NUMERIC(5, 2) DEFAULT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l3_id) REFERENCES eg_sections(ID),
    FOREIGN KEY(section_tag) REFERENCES eg_l3_tags(ID),
    UNIQUE (l3_id)
);
CREATE INDEX ON eg_l3_tag_name_mapping(l3_id);
'''

'''
Holds the updated test data combined with passage and q_string whose passage was splited in original eg_test table.
    • qdata:  updated qdata where passage is combined with q_string
    • answer: updated answer where sol_passage is combined with answer_string
'''
eg_temp_test_to_solve_passage_conflict = '''
CREATE TABLE eg_temp_test_to_solve_passage_conflict (
    ID INTEGER NOT NULL,
    qdata TEXT NOT NULL,
    answer TEXT,
    PRIMARY KEY(ID),
    FOREIGN KEY(ID) REFERENCES eg_tests(ID)
);
CREATE INDEX ON eg_temp_test_to_solve_passage_conflict(ID);
'''

'''
Holds all topic tags.
    • tag_name                      : Topic/Tag name
    • passage_required_in_question  : If the value is true then it denotes that the question must have passage
    • date_created                  : Date the tag was created
    • article_data_1                : Article data in English for the tag
    • article_data_2                : Article data in Hindi for the tag
    • article_pdf_file              : This key to store the location of article pdf which is json formate according to the article language
        {
            'language': "Location of pdf url"
            '1': 'static/.../1_1.pdf'
            '2': 'static/.../1_2.pdf'
        }
'''
eg_global_question_tags = '''
CREATE TABLE eg_global_question_tags (
    ID SERIAL NOT NULL,
    tag_name VARCHAR(255) NOT NULL,
    passage_required_in_question BOOLEAN,
    user_id INETGER NOT NULL REFERENCES eg_1_users(ID),
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    article_data_1 TEXT,
    article_data_2 TEXT,
    article_pdf_file JSON,
    PRIMARY KEY(ID),
    UNIQUE (tag_name)
);
'''

'''
Holds records of QC
    • tag_id                            : ID of tags
    • lang_code                         : Language code of the article
    • qc_user_id                        : User ID who has done QC
    • qc_date                           : Timestamp when QC is being done
    • qc_review_user_id                 : User ID who has reviewed QC
    • qc_review_date                    : Timestamp when QC is being reviewed
    • qc_review_fail_comment            : Comment of QC Failed
    • qc_review_fail_screenshots        : Screenshots of Article Failed
    • status                            : QC status (True: QC Passed, NULL: QC Failed or QCR Railed)
'''
eg_global_tag_article_quality_check_tracking = '''
CREATE TABLE eg_global_tag_article_quality_check_tracking (
    ID SERIAL NOT NULL,
    tag_id INTEGER NOT NULL,
    lang_code VARCHAR(2) NOT NULL,
    qc_user_id INTEGER NOT NULL,
    qc_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    qc_review_user_id INTEGER,
    qc_review_date TIMESTAMP WITH TIME ZONE,
    qc_review_fail_comment TEXT,
    qc_review_fail_screenshots TEXT,
    status BOOLEAN DEFAULT TRUE,
    PRIMARY KEY(ID),
    FOREIGN KEY (tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (qc_user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (qc_review_user_id) REFERENCES eg_1_users(ID),
    UNIQUE (tag_id, lang_code, status)
);
'''

'''
Holds record of those users who add/edit the article of the global question tag.
    • tag_id            : global question tag ID
    • user_id           : User ID who add/edit the data
    • last_updated_date : UTC time at which the user has add/edit the article
'''
eg_tracking_global_question_tags_article = '''
CREATE TABLE eg_tracking_global_question_tags_article (
    ID SERIAL NOT NULL,
    tag_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    last_updated_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
);
'''

'''
Holds mapping for l2_id and question topic tags.
    • l2_id : ID of L2
    • que_tag_id : Question tag ID which is mapped to this L2
'''
eg_l2_id_global_question_tags_mapping = '''
CREATE TABLE eg_l2_id_global_question_tags_mapping (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    que_tag_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (l2_id, que_tag_id),
    FOREIGN KEY (que_tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID)
);
'''
########################################## QUIZ TABLES #######################################################

'''
Holds the quiz data
    • quiz_name : quiz title
    • qdata     : questions data are structued in json format
                  DS: {'sec_details': [{'sec_id': section id, 'sec_name': {language key: section name in that language}, 'sec_questions': ['order_sign': order sign in array, 'qtmpl': question template, 'qid': question id, 'que': {language key: {'q_option': question options in array, 'q_string': question string}}]}]}
    • answer    : answers of the questions in json format
                  DS: {section id: {question id: {language key: [right option in array, explanation]}}}
    • sect_data : meta data of the sections in json formate
                  DS: {section id: {'max_marks': 1, 'q_count': 20}}
    • duration  : total time of the quiz in seconds
    • l2_id     : Level 2 exam id
'''
eg_quizes = '''
CREATE TABLE eg_quizes (
    ID SERIAL NOT NULL,
    quiz_name VARCHAR(255) NOT NULL,
    qdata TEXT NOT NULL,
    answer TEXT NOT NULL,
    sect_data TEXT NOT NULL,
    duration INTEGER NOT NULL,
    l2_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID)
);
CREATE INDEX ON eg_quizes(l2_id);
'''

'''
To store meta data of quizes
    • lang_supported
        Holds the ids of languages that the current quiz is available in
    • quiz_free
        Whether the quiz is free
    • origin_source
        Keeps a track of original source
    • origin_wl_id
        The whitelabel client id who owns it.
    • visibility
        This column decides the visibility of the quizes. quizes can be in the below levels of visibility:
            1. Published    : User can see this quiz
                              visibility - 9
            2. In Review    : quiz just uploaded and is under review. It will not be displayed to user.
                              visibility - 7
            3. Archieve     : quiz just kept for historical purpose
                              visibility - 5
            4. Delete       : quiz which have to delete due to some reasons. 
                              visibility - 3                                              
'''
eg_quiz_meta = '''
CREATE TABLE eg_quiz_meta (
    ID INTEGER NOT NULL,
    lang_supported VARCHAR(45) NOT NULL,
    quiz_submitted_count INTEGER NOT NULL DEFAULT 0,
    quiz_free BOOLEAN NOT NULL DEFAULT TRUE,
    visibility NUMERIC(1) NOT NULL DEFAULT 9,
    origin_wl_id INTEGER NOT NULL,
    popularity INTEGER NOT NULL DEFAULT 0,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (ID) REFERENCES eg_quizes(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
CREATE INDEX ON eg_quiz_meta(origin_wl_id);
CREATE INDEX ON eg_quiz_meta(date_created);
CREATE INDEX ON eg_quiz_meta(visibility);
'''

'''
Holds the L5 id and the question ids used in the quizes according to L2 id.
We saves all question ids used for generating previous quizes.
So that that questions will not be used in next quizes.
    • l2_id         : L2 id
    • used_questions: json formatted data
                      {l5 id: [question ids]}
'''
eg_quiz_used_question = '''
CREATE TABLE eg_quiz_used_question (
    ID SERIAL NOT NULL,
    l2_id INTEGER UNIQUE NOT NULL,
    used_questions TEXT NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID)
);
'''

'''
Whenenver a quiz is started, a corrsponding quiz token is set in database as well as cookie, which is verified when the test
is submitted later on, and then removed subsequently
    • user_id       : foreign key which references to the eg_user table's ID column
    • quiz_id       : foreign key which references to the eg_quizes table's ID column
    • quiz_token    : quiz session token
    • date_created  : timestamp when the quiz started
'''
eg_quiz_session = '''
CREATE TABLE eg_%s_quiz_session (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    quiz_id INTEGER NOT NULL,
    quiz_token VARCHAR(255) NOT NULL,
    date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (quiz_id) REFERENCES eg_quizes(ID)
);
'''

'''
Holds the report data of the attempted quiz according to the user
    • user_id           : foreign key which references to the eg_user table's ID column
    • quiz_id           : foreign key which references to the eg_quizes table's ID column
    • report_insight    : report data in json format
                          DS: {section id: {'not_visited': not visited question count, 'not_answered': not answered question count, 'solve_later': solve later question count, 'correct': correct question count, 'wrong': wrong question count, 'marks_scored': marks scored by user, 'total_marks': total marks, 'total_questions': question count, 'sec_idx': section index}}
    • user_input_insight: user input data in json format
                          DS: {section id: {'user_input': [{question id: []}]}}
    • marks_scored      : marks scored by user
    • time_taken        : time taken by user
    • quiz_difficulty   : quiz difficulty marked by user
    • quiz_rating       : quiz rating given by user
    • quiz_comment      : comment of a quiz written by user
    • default_language  : quiz submitted on that language
    • date_submitted    : timestamp when user submitted their quiz

Note:
    Previously we used to save 'user_input' data in report_insight column.
    But for quiz analytics data and performance related metrics we do not need 'user_input' data.
    It makes the report page open quickly and saves the un-necessary data to be sent when only an overview of report is needed.
    That data only be used to show solutions of the quiz and the user submitted answer of the questions.
    So, we are saving the 'user_input' data into another column named as 'user_input_insight'.
'''
eg_quiz_report = '''
CREATE TABLE eg_%s_quiz_report (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    quiz_id INTEGER NOT NULL,
    report_insight TEXT NOT NULL,
    user_input_insight TEXT NOT NULL,
    marks_scored NUMERIC(5, 2) NOT NULL,
    time_taken INTEGER NOT NULL,
    quiz_difficulty NUMERIC(1),
    quiz_rating NUMERIC(1),
    quiz_comment TEXT,
    default_language VARCHAR(5) NOT NULL,
    date_submitted TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (quiz_id) REFERENCES eg_quizes(ID)
);
'''

'''
For calculating rank in quiz:

The only point of this table is to maintain the maximum marks obtaiened by a user for a given quiz.
This helps to calculate accurate rank, and not take into account multiple submission of same quiz by a user.
    • report_id         : foreign key which references to the eg_quiz_report table's ID column
    • marks_scored      : marks scored by user
    • time_taken        : time taken by user
    • date_submitted    : timestamp when user submitted their quiz
'''
eg_quiz_ranker = '''
CREATE TABLE eg_%s_quiz_ranker (
    report_id INTEGER NOT NULL,
    marks_scored NUMERIC(5, 2) NOT NULL,
    time_taken INTEGER NOT NULL,
    date_submitted TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(report_id),
    FOREIGN KEY (report_id) REFERENCES eg_%s_quiz_report(ID)
);
'''

'''
This table is created for save ids data of quiz where it has following columns:
    • q_id          : ID of question
    • section_id    : ID of section
    • test_id       : ID of test in which question belongs
    • quiz_id       : ID of quiz in which question belongs
'''
eg_generated_quiz_ids_data = '''
CREATE TABLE eg_generated_quiz_ids_data (
    ID SERIAL NOT NULL,
    q_id VARCHAR(64) NOT NULL,
    section_id VARCHAR(64) NOT NULL,
    test_id INTEGER NOT NULL,
    quiz_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE (test_id, quiz_id, section_id, q_id),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (quiz_id) REFERENCES eg_quizes(ID)
);
'''

########################################## DATA TRACKING TABLES #######################################################

'''
This table is used to track, which level was creeated or edited at which time.
    • exam_id              : Store the L0/L1/L2 ID
    • user_id              : ID of user who perform any activity
    • activity_type        : Store which type of operation was performed. The following are the activity with their integer keys
                                1. Add Level      : 1
                                2. Update Level   : 2
    • curr_name            : Store the level name.
    • updated_name         : Store the level name. When we add new level then this column will be blank and when we update the level then new name will be store in this column
    • date_created         : The time at which the user perform any activity at any level
'''
eg_tracking_exams_add_update = '''
CREATE TABLE eg_tracking_exams_add_update (
    ID SERIAL NOT NULL,
    exam_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    activity_type NUMERIC(1) NOT NULL,
    curr_name TEXT NOT NULL,
    updated_name TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID)
);
'''

'''
This table is used to monitor which user has downloaded config file for which l5_ids. Downloaded files are used to generated docx files.
    • l5_ids        : Store list of Level 5 ids
    • l5_count      : Store length of l5_ids
    • user_id       : Store id of users who have downloaded the test config files.
    • date_created  : Date at which files are downloaded by the user
'''
eg_tracking_download_test_docx_data = '''
CREATE TABLE eg_tracking_download_test_docx_data (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    l5_ids JSON,
    l5_count INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID)
);
'''

'''
This table is used to monitor which user has alloted coupons to which client
    • origin_wl_id              : Store id of client to which the coupon has been alloted
    • admin_user_id             : Store id of admin user who is carrying out the allotment operation
    • sales_representative_id   : Store id of sales representative who brought this coupon sale
    • coupon_sales_amount       : The amount (in rupees exclusive of GST) for this coupon sale
    • creation_reason           : Store reason for creating new coupons
    • date_created              : Date at which coupons are alloted to the client
    • batch_id                  : It is used to group all newly created coupons. Also by this, we can tell which coupon is created by which user.
                                  Also, batch_id is used to download coupons, since each coupons generated at the same time will belongs to the same batch.

TODO: ADD FOREIGN KEY constraint on batch_id which will reference to the column "batch_id" of table "eg_coupons"
'''
eg_global_tracking_allot_new_coupons = '''
CREATE TABLE eg_global_tracking_allot_new_coupons (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    admin_user_id INTEGER NOT NULL,
    sales_representative_id INTEGER NOT NULL,
    coupon_sales_amount NUMERIC(8,2) NOT NULL,
    creation_reason TEXT NOT NULL,
    batch_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (user_id) REFERENCES eg_global_users(ID),
    FOREIGN KEY (sales_representative_id) REFERENCES eg_global_users(ID)
);
'''

'''
This table is used to  track student leads.

Columns description:
    • user_name                     : name of the user
    • user_email                    : email_id of the user   
    • user_phone                    : phone no of the user    
    • city                          : city name to which  user belongs
    • exam_name                     : exam_name for which user is preparing         
    • new_lead                      : boolean value which denotes if the user is new or old 
                                      depending if it exists in eg_1_user then he is old user and it's value is false      
    • source                        : name of the source                   
'''

eg_tracking_student_leads = '''
CREATE TABLE eg_tracking_student_leads (
    ID SERIAL NOT NULL,
    user_name VARCHAR(255) UNIQUE NOT NULL,
    user_email VARCHAR(255) UNIQUE NOT NULL,
    user_phone VARCHAR(10) NOT NULL,
    city VARCHAR(255) NOT NULL,
    exam_name VARCHAR(255) NOT NULL,
    new_lead BOOLEAN DEFAULT TRUE NOT NULL,
    source VARCHAR(20) NOT NULL,
    PRIMARY KEY (ID)
);
'''

'''
This table is used to monitor which user has updated features for whitelabel clients from toggle features page.
    • user_id       : Store id of users who have updated the features.
    • origin_wl_id  : Store id of client for which the feature was updated.
    • feature_key   : Key of the feature that was updated.
    • activity_type : Activity Type would be based on action by user for feature. E.g: Enable or Disable the feature. Following are the activity types with their keys. 
            1. Enabled      : 1
            2. Disabled     : 0
    • date_created  : Date the feature was updated.
'''
eg_tracking_whitelabel_allowed_features_toggle = '''
CREATE TABLE eg_tracking_whitelabel_allowed_features_toggle (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    feature_key VARCHAR(32) NOT NULL,
    activity_type NUMERIC(1) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
This table is used to monitor which user has activated all tests for which portal and user.
    • user_id                   : Store id of user who activated all tests.
    • origin_wl_id              : Store the client id.
    • user_id_activated         : Store id of user for whom all tests are activated.
    • date_created              : Date at which all tests are activated.
'''
eg_tracking_activate_all_tests = '''
CREATE TABLE eg_tracking_activate_all_tests (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id_activated INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
);
'''

'''
This table stores L1 exam id with user id here one l1 exam can have only one user
l1_id   - L1 exam id
user_id - User id
'''
eg_l1_user_mapping = '''
CREATE TABLE eg_l1_user_mapping (
    ID SERIAL NOT NULL,
    l1_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l1_id) REFERENCES eg_exams(ID),
    FOREIGN KEY(user_id) REFERENCES eg_1_users(ID),
    UNIQUE (l1_id)
);
'''

'''
This table stores L1 exam id with user id here one l2 exam can have only one user
l2_id   - L2 exam id
user_id - User id
'''
eg_l2_user_mapping = '''
CREATE TABLE eg_l2_user_mapping (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY(user_id) REFERENCES eg_1_users(ID),
    UNIQUE (l2_id)
);
'''

'''
"eg_global_question_tag_mapping" holds details of qdata in l5 tests with question data only where que_topic_id is available
    • sec_id                   : It is the ID of each section in the l5 test.
    • q_id                     : Question ID.
    • pid                      : Passage ID.
    • order_sign_idx_0         : Stores the group code for all question belonging to curret question's group (convention is to keep it 1 more than the previous group code)
    • que_topic_id             : Topic ID related to question.
    • lang_id                  : Language ID for each language. e.g. 1 for English, 2 for Hindi, etc.
    • que_signature            : Contains hash code of concatinated "question string" and "correct option"
    • difficulty_level         : Difficulty level for the question
                                    0 : Easy
                                    1 : Medium
                                    2 : Hard
    • que_template             : Type of question
                                    1 : Single Choice
                                    2 : Multiple Choice
                                    3 : True/False
                                    4 : Subjective Numeric
                                    5 : Subjective Non-Numeric
    • total_option             : Total options in question
    • last_updated             : Store the Date in TIMESTAMP Format when question is updated or created.
'''
eg_global_question_tag_mapping = '''
CREATE TABLE eg_global_question_tag_mapping (
    ID SERIAL NOT NULL,
    l5_id INTEGER NOT NULL,
    sec_id VARCHAR(255) NOT NULL,
    q_id VARCHAR(255) NOT NULL,
    pid VARCHAR(255),
    order_sign_idx_0 INTEGER NOT NULL,
    que_topic_id INTEGER NOT NULL,
    lang_id INTEGER NOT NULL,
    que_signature VARCHAR(255),
    difficulty_level INTEGER DEFAULT NULL,
    que_template INTEGER NOT NULL,
    total_option INTEGER NOT NULL,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (que_topic_id) REFERENCES eg_global_question_tags(ID),
    UNIQUE (l5_id, sec_id, q_id, lang_id)
);

CREATE INDEX ON eg_global_question_tag_mapping(l5_id);
CREATE INDEX ON eg_global_question_tag_mapping(que_topic_id);
CREATE INDEX ON eg_global_question_tag_mapping(que_signature);
'''
######################################### UPCOMING EXAMS TABLES ################################################

'''
"eg_exams_calendar" table holds the data for the exams which will be conducted in the future.
    • start_date                : Start date of the exams
    • end_date                  : End date of the exams
    • tentative_date            : Boolean varialbe which is used to used to know that the daterange from start_date and end_date is tentative or not
    • exam_url                  : URL of Level 2 exam
    • l2_id                     : ID of Level 2 exams
    • reference_url             : URL from where the exam date is confirmed
    • event_type                : Id of events name. Events are various phases associated with the exam like 'Application date', 'Payment date', etc
                                  Various exam event types are defined in the 'wl_admin' handler.
                                    1. Application date      : 1
                                    2. Payment date          : 2
                                    3. Admit card date       : 3
                                    4. Exam date             : 4
                                    5. Result date           : 5

'''
eg_exams_calendar = '''
CREATE TABLE eg_exams_calendar (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    date_start TIMESTAMP WITH TIME ZONE NOT NULL,
    date_end TIMESTAMP WITH TIME ZONE NOT NULL,
    tentative_date BOOLEAN DEFAULT FALSE NOT NULL,
    reference_url TEXT,
    event_type INTEGER NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE (l2_id, event_type),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID)
);
'''

'''
This table is used to track which user has updated which L2 exams
    • user_id                   : ID of user who has updated upcoming L2 exams
    • exam_calender_id          : ID of exams which has been updated by user of ID "user_id"
    • date_updated              : The time at which the user has updated upcoming exams
'''
eg_tracking_exams_calendar = '''
CREATE TABLE eg_tracking_exams_calendar (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    exam_calender_id INTEGER NOT NULL,
    date_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (exam_calender_id) REFERENCES eg_exams_calendar (ID)
);
'''
eg_tracking_exams_reordering = '''
    CREATE TABLE eg_tracking_exams_reordering (
        ID SERIAL NOT NULL,
        user_id INTEGER NOT NULL,
        exam_id INTEGER,
        section_id INTEGER,
        level INTEGER NOT NULL,
        date_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
        PRIMARY KEY (ID),
        FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
        FOREIGN KEY (section_id) REFERENCES eg_sections (ID),
        FOREIGN KEY (exam_id) REFERENCES eg_exams (ID)
    );
    '''

'''
This table is used to track, at which book what type of activity was performed at which time.
    • book_id                   : ID of books at which any activity was performed by the user
    • user_id                   : ID of user who perform any activity at the book
    • activity_type             : Store which type of operation was performed. The following are the activity with their integer keys
                                    1. Generate the images          : 1
                                    2. Generate the book            : 2
                                    3. Download the book single PDF : 3
                                    4. Download the all PDF in ZIP  : 4
    • date_updated              : The time at which the user perform any activity at the book
'''

eg_tracking_testseries_book_project_activities = '''
    CREATE TABLE eg_tracking_testseries_book_project_activities (
        ID SERIAL NOT NULL,
        book_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        activity_type NUMERIC(1) NOT NULL,
        date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
        PRIMARY KEY (ID),
        FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
        FOREIGN KEY (book_id) REFERENCES eg_book_details(ID)
    );
'''

'''
This table is used to track user for update test solution
    • user_id                   : ID of user who update test
    • test_id                   : ID of test which updated
    • date_updated              : The time at which user update test solution
'''

eg_user_tracking_for_update_solution = '''
    CREATE TABLE eg_user_tracking_for_update_solution (
        ID SERIAL NOT NULL,
        user_id INTEGER NOT NULL,
        test_id INTEGER NOT NULL,
        date_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
        PRIMARY KEY(ID),
        FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
        FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
    );
'''
######################################### YOUTUBE PROJECT TABLES ################################################

'''
eg_yt_used_quiz table Holds the L5 id and the question ids used in the quizes according to L2 id.
We saves all question ids used for generating previous quizes.
where l2_id holds L2_id of quiz wich is foreign key for the eg_exam(id)
and last release date store date of last release quiz to generate previous frame for intro end frame
So that that questions will not be used in next quizes.
    • l2_id                   : L2 id
    • used_questions          : json formatted data
                                {l5 id: [question ids]}
    • yt_playlist_id          : plalist id
    • last_quiz_release_date  : date of previous released quiz
    • no_of_dumped_videos     : total number of videos that has been dumped
'''

eg_yt_used_quiz = '''
CREATE TABLE eg_yt_used_quiz (
    ID SERIAL NOT NULL,
    l2_id INTEGER UNIQUE NOT NULL,
    used_questions TEXT NOT NULL,
    yt_playlist_id TEXT,
    no_of_dumped_videos INT NOT NULL,
    last_quiz_release_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID)
);
'''


'''
This table will save following youtube video info:
l2_id, video_id, upload_date, yt_playlist_id, video_title
'''

eg_yt_uploded_videos_info = '''
CREATE TABLE eg_yt_uploaded_videos_info (
    ID SERIAL NOT NULL,
    l0_id INTEGER,
    l2_id INTEGER,
    video_id VARCHAR(20) NOT NULL UNIQUE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    yt_playlist_id VARCHAR(60),
    video_title VARCHAR(100),
    PRIMARY KEY(ID),
    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY(l0_id) REFERENCES eg_exams(ID)
)
'''
######################################### DATA ANALYTICS TABLES ################################################

'''
Holds record of l2 exams rating
    • l2_id              : ID of Level 2 exams
    • user_rating        : Rating of L2 exams
    • user_count         : No of user who has given rating
    • recheck_rating     : It is used to update "user_rating" column if the rating in eg_user_report for the particular date is NULL, it is done so as to update rating which is updated by the user after sometime
    • date_created       : Time at which rating is recorded
    • last_update_date   : UTC time when the current row was last updated. Its used so that later we can verify whether all the rows are getting updated by the exam rating update utility.

NOTE: Data for this table is calculated from eg_1_user_report. "user_rating" is calculated by taking the average of "test_rating" of "user_report" table by aggregating it on the basis of "date_submitted"
      on hourly basis. This is done by running the script "autoUpdateEgAnalyticsL2ExamRating.py". UNIQUE constraint on (L2_id, date_created) is required to update the "user_rating" for the "time" on which the script
      is running because while the script is running, there may be the case that new record is created in the "eg_user_report" and that data will not be captured in the current record.
'''
eg_analytics_l2_exam_rating = '''
CREATE TABLE eg_analytics_l2_exam_rating (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    user_rating INTEGER NOT NULL,
    user_count INTEGER NOT NULL,
    recheck_rating BOOLEAN DEFAULT FALSE NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE (l2_id, date_created),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID)
);
'''

'''
Holds record of android app rating
    • app_package_id                : ID of android app package
    • daily_average_rating          : Average star rating this app received across all ratings submitted up to and including the past day. For each user submitting a rating,
                                      only their most recent rating of the app is counted.
    • total_average_rating          : Average star rating this app has received across all ratings submitted.
    • date_created                  : Date at which app_rating is given by the user
    • last_update_date              : UTC time when the current row was last updated. Its used so that later we can verify whether all the rows are getting updated by the app rating update utility.
'''
eg_analytics_android_app_rating = '''
CREATE TABLE eg_analytics_android_app_rating (
    ID SERIAL NOT NULL,
    app_package_id INTEGER NOT NULL,
    daily_average_rating NUMERIC(3, 2),
    total_average_rating NUMERIC(3, 2),
    date_created TIMESTAMP WITH TIME ZONE NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (app_package_id, date_created),
    FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
);
'''

'''
Holds record of android app crashes
    • app_package_id                : ID of android app package
    • daily_crash_count             : Crash reports collected from Android devices whose users have opted in to automatically share usage and diagnostics data.
    • daily_anr_count               : Application not responding (ANR) reports collected from Android devices whose users have opted in to automatically share usage and diagnostics data.
    • date_created                  : Date at which app crash occur
    • last_update_date              : UTC time when the current row was last updated. Its used so that later we can verify whether all the rows are getting updated by the app crash update utility.
'''
eg_analytics_android_app_crashes = '''
CREATE TABLE eg_analytics_android_app_crashes (
    ID SERIAL NOT NULL,
    app_package_id INTEGER NOT NULL,
    daily_crash_count INTEGER NOT NULL,
    daily_anr_count INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (app_package_id, date_created),
    FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
);
'''

'''
Holds record of android app installs
    • app_package_id                : ID of android app package
    • daily_user_installs           : "Unique Users" who installed the app on one or more of their devices for the first time.
                                      We are targetting the metric for "Unique Users" as it will be directly compared against user signups.
    • active_device_installations   : Number of Android devices that have been online at least once in the past 30 days that have your app installed.
    • install_events                : How many times the app has been installed on a device, including devices that previously uninstalled your app and are installing it again.
    • update_events                 : How many times the app has been updated.
    • uninstall_events              : How many times the app has been uninstalled.
    • date_created                  : Date at which user installs the app
    • last_update_date              : UTC time when the current row was last updated. Its used so that later we can verify whether all the rows are getting updated by the app install update utility.
'''
eg_analytics_android_app_installs = '''
CREATE TABLE eg_analytics_android_app_installs (
    ID SERIAL NOT NULL,
    app_package_id INTEGER NOT NULL,
    daily_user_installs INTEGER NOT NULL,
    active_device_installations INTEGER NOT NULL,
    install_events INTEGER NOT NULL,
    update_events INTEGER NOT NULL,
    uninstall_events INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    UNIQUE (app_package_id, date_created),
    FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
);
'''

eg_analytics_freshdesk_ticket_status = '''
CREATE TABLE eg_analytics_freshdesk_ticket_status (
    ID SERIAL NOT NULL,
    freshdesk_ticket_id INTEGER NOT NULL,
    open INTEGER NOT NULL,
    pending INTEGER NOT NULL,
    resolved INTEGER NOT NULL,
    closed INTEGER NOT NULL,
    last_update_date TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (freshdesk_ticket_id) REFERENCES eg_freshdesk_ticket_insight(freshdesk_ticket_id)
);
'''

# Indexing has been done for the table of privileged client for columns "user_id" and "test_id" where we executing the below query.
eg_question_input_analytics = '''
CREATE TABLE eg_%s_question_input_analytics (
    ID SERIAL NOT NULL,
    user_id integer NOT NULL,
    test_id integer NOT NULL,
    editing boolean NOT NULL,
    date_created timestamp with time zone DEFAULT timezone('UTC'::text, now()) NOT NULL,
    q_id character varying(255),
    sec_id character varying(255),
    lang_code character varying(2),
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID)
);
'''

'''
Holds records of QC
    • test_id                           : ID of tests
    • sec_id                            : Section ID of a test
    • q_id                              : Question ID
    • lang_code                         : Language code of the question
    • qc_user_id                        : User ID who has done QC
    • qc_date                           : Timestamp when QC is being done
    • qc_review_user_id                 : User ID who has reviewed QC
    • qc_review_date                    : Timestamp when QC is being reviewed
    • qc_review_fail_comment            : Comment of QC Failed
    • qc_review_fail_screenshots        : Screenshots of Question Failed
    • passed_qc_review_fail_user_id     : User ID who has failed the reviewed QC
    • passed_qc_review_fail_date        : Reviewed Failed QC date
    • passed_qc_review_fail_comment     : Comment of QC Review Failed
    • passed_qc_review_fail_screenshots : Screenshots of QC Review Failed
    • status                            : QC status (True: QC Passed, NULL: QC Failed or QCR Railed)
    • auto                              : QC done by status (True: auto QC done, NULL: QC done by user)
    • force_recheck                     : If value is True then recheck in autoUpdateAllQcCompletedInEgTestMetaTable.py otherwise do nothing
'''
eg_question_quality_check_tracking = '''
CREATE TABLE eg_%s_question_quality_check_tracking (
    ID SERIAL NOT NULL,
    test_id INTEGER NOT NULL,
    sec_id VARCHAR(255) NOT NULL,
    q_id VARCHAR(255) NOT NULL,
    lang_code VARCHAR(2) NOT NULL,
    qc_user_id INTEGER NOT NULL,
    qc_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    qc_review_user_id INTEGER,
    qc_review_date TIMESTAMP WITH TIME ZONE,
    qc_review_fail_comment TEXT,
    qc_review_fail_screenshots TEXT,
    passed_qc_review_fail_user_id INTEGER,
    passed_qc_review_fail_date TIMESTAMP WITH TIME ZONE,
    passed_qc_review_fail_comment TEXT,
    passed_qc_review_fail_screenshots TEXT,
    status BOOLEAN DEFAULT TRUE,
    auto BOOLEAN,
    force_recheck BOOLEAN DEFAULT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (qc_user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (qc_review_user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (passed_qc_review_fail_user_id) REFERENCES eg_%s_users(ID),
    UNIQUE (test_id, sec_id, q_id, lang_code, status)
);
'''

'''
Holds records of QP
    • test_id                           : ID of tests
    • sec_id                            : Section ID of a test
    • q_id                              : Question ID
    • lang_code                         : Language code of the question
    • qp_user_id                        : User ID who has done QP
    • qp_date                           : Timestamp when QP is being done
    • qp_review_fail_user_id            : User ID who has failed the reviewed QP
    • qp_review_fail_date               : Reviewed Failed QP date
    • qp_review_fail_comment            : Comment of QP Review Failed
    • qp_review_fail_screenshots        : Screenshots of QP Review Failed
    • status                            : QP status (True: QP Passed, NULL: QP Failed)
    • force_recheck                     : If value is True then recheck in autoUpdateAllQcCompletedInEgTestMetaTable.py otherwise do nothing
'''
eg_question_question_pass_tracking = '''
CREATE TABLE eg_%s_question_question_pass_tracking (
    ID SERIAL NOT NULL,
    test_id INTEGER NOT NULL,
    sec_id VARCHAR(255) NOT NULL,
    q_id VARCHAR(255) NOT NULL,
    lang_code VARCHAR(2) NOT NULL,
    qp_user_id INTEGER NOT NULL,
    qp_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    qp_review_fail_user_id INTEGER,
    qp_review_fail_date TIMESTAMP WITH TIME ZONE,
    qp_review_fail_comment TEXT,
    qp_review_fail_screenshots TEXT,
    status BOOLEAN DEFAULT TRUE,
    auto BOOLEAN,
    force_recheck BOOLEAN DEFAULT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (qp_user_id) REFERENCES eg_%s_users(ID),
    FOREIGN KEY (qp_review_fail_user_id) REFERENCES eg_%s_users(ID),
    UNIQUE (test_id, sec_id, q_id, lang_code, status)
);
'''

'''
Holds records of origin and destinition source 
    • dest_l5_id                        : L5 ID of a destination test
    • dest_sec_id                       : Section ID of destination test
    • dest_q_id                         : Question ID of destination test
    • question_source_location          : Store the source location of question in JSON Format
                                          {
                                              'l5_id': L5 ID of source test,
                                              'sec_id': Section ID of source test,
                                              'q_id': Question ID of source test 
                                          }
    • date_created                      : Timestamp when new test is created

'''
eg_dtc_question_origin_source = '''
CREATE TABLE eg_dtc_question_origin_source (
    ID SERIAL NOT NULL,
    dest_l5_id INTEGER NOT NULL,
    dest_sec_id VARCHAR(255) NOT NULL,
    dest_q_id VARCHAR(255) NOT NULL,
    question_source_location TEXT NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (dest_l5_id) REFERENCES eg_tests(ID),
    UNIQUE (dest_l5_id, dest_sec_id, dest_q_id)
);
'''

'''
Holds the analytics of playing video course video
    • video_id                        : Stored the id of video stored in eg_video_courses_dropbox_videos
    • user_id                         : Stored the id of user who played the video
    • date_created                    : Time at which user played the video
    • origin_wl_id                    : whitelabel client id to which the above user_id belongs
'''
eg_dropbox_video_play_analytics = '''
CREATE TABLE eg_dropbox_video_play_analytics (
    ID SERIAL NOT NULL,
    video_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    xda_device_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (video_id) REFERENCES eg_video_courses_dropbox_videos(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''
################################################################################################################

################################################################################################################

'''
Used for storing list of android activity
    • ID                : activity id used for primary key
    • activity_name     : activity name used in android app
    • activity_label    : name of activity to display in the human readable form
'''
eg_firebase_android_activity = '''
CREATE TABLE eg_firebase_android_activity (
    ID SERIAL NOT NULL,
    activity_name VARCHAR(100) NOT NULL,
    activity_label VARCHAR(100) NOT NULL,
    PRIMARY KEY (ID)
);
'''

'''
Holds template of notifications
    • id                : Notification template id used as primary key
    • title             : Title of the notification to send
    • content           : Content of notification body
    • image_path        : Path of image to be sent along with the notification
    • activity_id       : id mapped to Intent of activity which is used for opening designated activity when clicked on app notification
    • extra_data        : Extra data to be passed to the opened activity
    • exam_id           : ID of exam
    • notification_type : Notification Type is used for automated pushing of notifications for "new test", and for now is defined as follows {"Others":"1", "New Test":"2", "New Offers":"3"};
    • origin_wl_id      : id of whitelabel client to which the template belongs
    • date_created      : Date on which the template is created
'''
eg_firebase_notification_data = '''
CREATE TABLE eg_firebase_notification_data (
    ID SERIAL NOT NULL,
    title VARCHAR(100) NOT NULL,
    content TEXT NOT NULL,
    image_path VARCHAR(250),
    activity_id INTEGER NOT NULL,
    activity_data TEXT,
    extra_data TEXT,
    exam_id INTEGER,
    notification_type INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (activity_id) REFERENCES eg_firebase_android_activity(ID),
    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Used for logging of sent notification templates
    • id                : notification log id
    • notification_id   : notification template id
    • user_id           : user_id of the user that sent the notification
    • origin_wl_id      : whitelabel client id to which the above user_id belongs
    • date_created      : Date on which the notification is sent
'''
eg_firebase_notification_log = '''
CREATE TABLE eg_firebase_notification_log (
    ID SERIAL NOT NULL,
    notification_id INTEGER NOT NULL,
    user_id INTEGER,
    origin_wl_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    test_notification BOOLEAN DEFAULT FALSE NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
    FOREIGN KEY (notification_id) REFERENCES eg_firebase_notification_data(ID)
);
'''
################################################################################################################

################################################################################################################

'''
Used to store cron script data
    • ID                : cron service id.
    • script_name       : name of script file to execute.

    Following cron_services are currently present in database:
         1. autoUpdateAllQcCompletedInEgTestMetaTable.py
         2. autoUpdateSectData.py
         3. autoUpdateL2JsonFromDb.py
         4. autoUpdateInvoiceToReproAPIAndUpdateOrderStatus.py
         5. autoUpdateColumnQueSignature.py
         6. duplicateCurrentAffairsL3L4L5.py
         7. autoUpdateL2ArticleOverview.py
         8. mergePassageWithQuestionStringAccordingL2Id.py
         9. autoFreeZoomAccountsPool.py
        10. autoRenewLiveZoomMeetingIDNearExpiry.py
        11. autoUpdateZoomS2SOAuthAccessToken.py
        12. autoUpdateStudentsForClassScheduledAfter10MinutesViaNotification.py
        13. autoRemoveNotOwnedPackages.py
        14. autoUpdateGlobalTransactionsTable.py
        15. removeUnwantedLevels.py
        16. auto_send_mail_when_multi_quality_server_is_off.py
        17. autoAlertMailOnDelayAutoPullZoomRecording.py
        18. updateZoomCloudStorageUsageInZoomAccountsTable.py
        19. autoGenerateQuizTest.py
        20.autoUpdatePortalCachedData.py
'''
# last_executed column has no default value as for the script which is running for the first time don't have last executed time.

eg_cron_services = '''
CREATE TABLE eg_cron_services (
    ID SERIAL NOT NULL,
    script_name VARCHAR(255) NOT NULL,
    PRIMARY KEY (ID)
);
'''

'''
Used for logging of time on which the cron was executed
    • ID                : log id
    • cron_id           : cron service id
    • date_created      : date and time on which cron service ran.
'''
eg_cron_services_log = '''
CREATE TABLE eg_cron_services_log (
    ID SERIAL NOT NULL,
    cron_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (cron_id) REFERENCES eg_cron_services(ID)
);
CREATE INDEX ON eg_cron_services_log(cron_id);
'''

'''
Stores records of Books
    • ID                            : Store the serial no.
                                        i.e. Book Id
    • test_url                      : Store the test_url
    • isbn                          : Store the Book isbn number
    • edition                       : Store the edition
    • orig_price                    : Store the original price (Maximum Retail Price / MRP)
    • curr_price                    : Store the current price (Net Selling Price / NSP)
    • orig_price_hard_cover         : Store the original price (Maximum Retail Price / MRP)
    • curr_price_hard_cover         : Store the current price (Net Selling Price / NSP)
    • orig_price_ebook              : Store the original price (Maximum Retail Price / MRP)
    • curr_price_ebook              : Store the current price (Net Selling Price / NSP)
    • book_title                    : Store the book title
    • book_subtitle                 : Store book subtitle
    • book_volume                   : Store book volume
    • book_lang                     : Store book language
    • cover_page_data
        Store the data which are used in book cover pages
            DS:
            {
                "after_book_subtitle": <string that comes below the subtitle>,
                "cover_main_pic_path": <This image is required to generate cover>,
                "chapter_distribution": <Stores the type of ID eg_l3_tags as type of L3 and its count included in the book>
                    {
                        "30": <Mock Test>,
                        "31": <Sectional Test>,
                        "32": <Topic-Wise Test>,
                        "33": <Previous Year Paper>,
                        "34": <Current Affairs>,
                        "45": <Practice Test>
                    },
                "book_spin_text": <Text that will be printed on spine of the book>,
                "back_cover_extra_param":<Details about the back cover>
                    {
                        "back_cover_code": <Version of back cover 1 or 3 currently in use.>,
                        "book_ids_for_back_cover_ad": <Used for back_cover_code- 2, takes book ids for advertisement>
                    }
            }
    • about_the_exam
        Store the Content of About the exam page
            {
                "about_us_heading": <Heading for about the exam page>,
                "about_the_exam": <Details about the exam if available>
            }
    • l1_name                       : Store the Exam name
    • all_img_links
        Store the all img path which are generated.
            {
                1. Book Front Cover
                2. Book After Front Cover
                3. Book Back Cover
                4. QR Code
                5. Front Cover Image Thumbnail For Kindle
                6. Cover Page Minified Image
                7. Copyright Image
                8. Copyright Image Without Printer Details
                9. Copyright Minified Image
                10. Inner Back Page Image
                11. Back Page Minified Image
                12. Back Page Image Without Price
                13. Spine Image
            }
    • created_files                 : Store List of those files which are generated in Docx format
    • date_created                  : Store the Date in TIMESTAMP Format when book is created
    • status                        : Store the status in numeric format
                                          0 = Pending, 1 = Processing, 2 = Completed
    • total_pages_in_book           : Store the total number of pages in a book.
    • all_merged_pdf_files          : Store the file path of final pdf files.
    • flipkart_pod_status           : Store the status of flipkart POD, that a particular book is available or not at flipkart.
    • info_last_updated             : Store the Date in TIMESTAMP Format when book information(Book Cover, Copyright page, About the exam) is updated or created.
    • content_last_updated          : Store the Date in TIMESTAMP Format when book content is updated or created.
    • book_type                     : Store the type of book. Following are the book type with their Integer Keys:
                                        1. l2_wise     : 1
                                        2. topic_wise  : 2
    • extra_book_details            : Store the extra book info in json format.
        {
            print_solution_in_book: 0 or 1              # Here 0 means we will not print the solution
            print_chapter_article_in_book: 0 or 1       # Here 0 means we will not print the article, basically this key is used only for topic wise book
            copyright_year (optional): <int>                       # Store the copyright year in integer format
            total_column_in_page: <int>                 # Store the total column in page of book in integer format
            print_previous_year (optional): <int>                  # Store the to print previous year in book or not, in integer format
            combat_mode (optional): <int>                          # Store data of combat mode which use to reduce spacing and 40% solution in book, in integer format
        }
    • origin_book_id_for_cloning    : Store the book id of source book from where we clone the book. Generally this feature will used when we want to create a book without solution 
'''
eg_book_details = '''
CREATE TABLE eg_book_details(
    ID SERIAL NOT NULL,
    test_url VARCHAR(255) NOT NULL,
    l2_id INTEGER NOT NULL,
    isbn VARCHAR(13) UNIQUE,
    edition VARCHAR(10) NOT NULL,
    orig_price NUMERIC(8,2) NOT NULL,
    curr_price NUMERIC(8,2) NOT NULL,
    orig_price_hard_cover NUMERIC(8,2),
    curr_price_hard_cover NUMERIC(8,2),
    orig_price_ebook NUMERIC(8,2),
    curr_price_ebook NUMERIC(8,2),
    book_title VARCHAR(50) NOT NULL,
    book_subtitle VARCHAR(50) NOT NULL,
    book_volume INTEGER,
    book_lang INTEGER NOT NULL,
    cover_page_data TEXT NOT NULL,
    about_the_exam TEXT NOT NULL,
    l1_name VARCHAR(50) NOT NULL,
    all_img_links TEXT,
    created_files TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    status INTEGER,
    total_pages_in_book INTEGER,
    all_merged_pdf_files TEXT,
    flipkart_pod_status BOOLEAN,
    info_last_updated TIMESTAMP WITH TIME ZONE,
    content_last_updated TIMESTAMP WITH TIME ZONE,
    book_type INTEGER NOT NULL,
    l2_id REFERENCES eg_exams(ID),
    extra_book_details TEXT,
    origin_book_id_for_cloning INTEGER,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_book_id_for_cloning) REFERENCES eg_book_details(ID),
    CONSTRAINT eg_book_details_isbn_minimum_length CHECK(LENGTH(isbn) = 13)
);
'''

'''
Stores the qdata, answer, test_insight, test_score_data
    • ID                    : Store the serial no.
    • book_id               : book id Referenced with book_details(ID) 
    • test_id               : Store the L5 id
    • chapter_name          : Store the name of the chapter
    • generate_status       : Store the status in numeric format
                                0 = Pending, 1 = Processing, 2 = Completed
    • section_name          : Store the name of the section (L3 name for L2 wise books and L4 name for topic wise books.)
    • last_l3_updated_date  : Store the date when L3 is updated
    • supported_lang        : Store the language of the test.
    • chapter_serial        : Store the serial of chapters selected while generating book.
    • test_sections         : Store the selected optional section of chapters for print stored section in book.
                                Data stored in this field as a list format
                                [
                                    <section_test_id>,
                                    <section_test_id>,...
                                ]
    • extra_chapter_details : Store custom header for selected chapters.
        {
            custom_chapter_first_page_header : "custom_chapter_first_page_header_url",
            article_type                     : "Store value 1 if artical pdf selected otherwise key not exist"
        }
'''
eg_book_data = '''
CREATE TABLE eg_book_data(
    ID SERIAL NOT NULL,
    book_id INTEGER NOT NULL,
    section_name VARCHAR(150),
    test_id INTEGER NOT NULL,
    chapter_name VARCHAR(150) NOT NULL,
    generate_status INTEGER NOT NULL DEFAULT 0,
    last_l3_updated_date TIMESTAMP WITH TIME ZONE,
    supported_lang INTEGER NOT NULL,
    chapter_serial INTEGER NOT NULL,
    test_sections JSON,
    extra_chapter_details JSON,
    UNIQUE (book_id, test_id),
    PRIMARY KEY (ID),
    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (l3_id) REFERENCES eg_sections(ID)
);
'''

'''
Stores records of eg_book_id_and_exam_id_mapping
    • ID            : Store the serial no.
    • book_id       : Store ID of eg_book_details table.
    • exam_id       : Store ID of eg_exams table.
'''
eg_book_id_and_exam_id_mapping = '''
CREATE TABLE eg_book_id_and_exam_id_mapping (
    ID SERIAL NOT NULL,
    book_id INTEGER NOT NULL, 
    exam_id INTEGER NOT NULL,
    PRIMARY KEY (ID),
    UNIQUE (book_id, exam_id),
    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID),
    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID)
);
'''

'''
Stores the book id with regenerate_code
    • ID                : Store the serial no.
    • book_id           : book id Referenced with book_details(ID) 
    • regenerate_code   : Store the regenerate_code
                          0 = Generate Only newly added chapters and skip generated chapter
                          1 = Generate the all chapters
    • enable_shuffling  : Store the shuffling status
                          False = Use same serial number of the section questions
                          True  = Shuffle the section questions
    • generate_images  : (True: Regenerate Book Images , NULL: Does not Regenarate Book Images)
'''
eg_book_queue = '''
CREATE TABLE eg_book_queue(
    ID SERIAL NOT NULL,
    book_id INTEGER UNIQUE NOT NULL,
    regenerate_code NUMERIC(1) NOT NULL DEFAULT 0,
    enable_shuffling BOOLEAN NOT NULL DEFAULT FALSE,
    generate_images BOOLEAN,
    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID)
);
'''

'''
Holds records of Book's chapter QC
    • chapter_id                        : ID of book's chapter
    • qc_user_id                        : User ID who has done QC
    • qc_date                           : Timestamp when QC is being done
    • passed_qc_review_fail_user_id     : User ID who has failed the passed QC
    • passed_qc_review_fail_date        : Passed QC Failed date
    • status                            : QC status (True: QC Passed, NULL: QC Failed)
'''
eg_book_chapter_quality_check_tracking = '''
CREATE TABLE eg_book_chapter_quality_check_tracking (
    ID SERIAL NOT NULL,
    chapter_id INTEGER NOT NULL,
    qc_user_id INTEGER NOT NULL,
    qc_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    passed_qc_review_fail_user_id INTEGER,
    passed_qc_review_fail_date TIMESTAMP WITH TIME ZONE,
    status BOOLEAN DEFAULT TRUE,
    PRIMARY KEY(ID),
    FOREIGN KEY (chapter_id) REFERENCES eg_book_data(ID),
    FOREIGN KEY (qc_user_id) REFERENCES eg_1_users(ID),
    FOREIGN KEY (passed_qc_review_fail_user_id) REFERENCES eg_1_users(ID),
    UNIQUE (chapter_id, status)
);
'''

'''
Holds record of those users who add/edit the meta_data, page_data and seo_data of the L2 Single Page.
    • l2_id             : level 2 exam id 
    • user_id           : User ID who add/edit the data
    • update_type       : Update Type would be based on the data which has been updated .Following are the update type with their Integer Keys:
                            1. page data   : 1
                            2. metadata    : 2
                            3. keywords    : 3
    • last_updated_date : UTC time at which the user has add/edit the data
'''
eg_tracking_l2_single_page_details = '''
CREATE TABLE eg_tracking_l2_single_page_details (
    ID SERIAL NOT NULL,
    l2_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    update_type INTEGER NOT NULL,
    last_updated_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
);
'''

'''
Holds record of those users who add/edit the meta_data, page_data and seo_data of the L2 Single Page.
    • user_id               : User ID who add/edit the data
    • level                 : Store that level where we check the duplicacy
    • level_ids             : Store Level IDs in json string format
    • duplicate_count       : Store total duplicate question count
    • report_generated_date : UTC time at which the user generate report
'''
eg_tracking_duplicate_question_report_activities = '''
CREATE TABLE eg_tracking_duplicate_question_report_activities (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    level INTEGER NOT NULL,
    level_ids TEXT NOT NULL,
    duplicate_count INTEGER NOT NULL,
    report_generated_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
);
'''
'''
Holds record of those users who delete the Question and data about the questions
    • l5_id                 : level 5 exam id
    • sec_id                : section id of deleted question
    • q_id                  : question id of deleted question
    • que_index             : question index of deleted question
    • que_topic_id          : question topic id of deleted question
    • que_details           : details of question deleted
    • user_id               : User ID who delete the question
    • date_created          : UTC time at which question is deleted
'''
eg_tracking_question_deletion = '''
CREATE TABLE eg_tracking_question_deletion (
    ID SERIAL NOT NULL,
    l5_id INTEGER NOT NULL,
    sec_id VARCHAR(255) NOT NULL,
    q_id VARCHAR(255) NOT NULL,
    que_index INTEGER NOT NULL,
    que_topic_id INTEGER,
    que_details TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (que_topic_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
);
'''

'''
This table is used to track, at which test what type of activity was performed at which time.
    • l5_id                         : Store L5 ID
    • user_id                       : ID of user who perform any activity at the L5
    • activity_type                 : Store which type of operation was performed. The following are the activity with their integer keys
                                        • Update Visibility            : 1
                                        • Update Pricing (Free/Paid)   : 2
    • activity_change_description   : Previous: <>
                                      Changed to: <>
    • date_created                  : The time at which the user perform any activity at the test
'''

eg_tracking_test_visibility_and_pricing_update = '''
CREATE TABLE eg_tracking_test_visibility_and_pricing_update (
    ID SERIAL NOT NULL,
    l5_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    activity_type NUMERIC(1) NOT NULL,
    activity_change_description TEXT NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
);
'''
################################################################################################################


################################ REVENUE RELATIONSHIP TABLES ###################################################

'''
This table is meant to hold the revenue relation details between the "Affiliate" and "Client".
Based on the settlement reationship modell defined here, payment is split to the client.

Now this table is also meant to hold the history of client revenue relationship as well.
This means that, it can happen that a client operated today with a 15% revenue sharing, and then later after
re-negotiating, it became 20%, then this table will have entries for both the scenarios.
But only one of them can be active at any given point. Therefor we have the column "currently_active".

Currently we support 2 types of settlements:
    1. Base Price Model
        • Base price of pack types (corresponds to "pack_type" column in eg_exam_packages table) is exclusively agreed upon while signing up the client
        • Based on that any sales made by client, amount above base price gets transferred to the client
    2. % Revenue Sharing
        • A base percentage is agrred upon for all the sales happening. And a cut from that
          gets tranferred to the client

Column details:
    • account_id
        This column will store the account id of client either for razor pay or stripe obtained from dashboard after registering the client

    • revenue_relationship_model_code
        Revenue relationship model codes. Currently it can have 2 values: 1 and 2.
            >> 1 implies "Base Price Model"
            >> 2 implies "% Revenue Sharing"
    
    • revenue_relationship_breakdown
        Details of the model

    • currently_active
        Whether the plan is currently active for the client
'''
eg_affiliate_client_revenue_relationship = '''
CREATE TABLE eg_affiliate_client_revenue_relationship (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    account_id TEXT NOT NULL,
    revenue_relationship_model_code INTEGER NOT NULL,
    revenue_relationship_breakdown TEXT NOT NULL,
    currently_active BOOLEAN DEFAULT FALSE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    UNIQUE(origin_wl_id, currently_active)
);
'''

'''
A common table for all clients to store user's test result data to evaluate their global ranking
Columns:
    • user_id : Represents user id belongs to whitelabel client
    • test_id : Represents test created by priviledge client
    • user_name : Represents user name belongs to whitelabel client
    • report_id : Represents report id of the user
    • origin_wl_id : Represents whitelabel client id
    • date_submitted : Represents test submission date
    • marks_scored : Represents marks scored in test
    • time_taken : Represents time taken to complete the test
'''
eg_whitelabel_client_user_global_ranking = '''
CREATE TABLE eg_whitelabel_client_user_global_ranking (
    user_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    user_name VARCHAR(255) NOT NULL,
    report_id INTEGER NOT NULL,
    marks_scored NUMERIC(5, 2) NOT NULL,
    time_taken NUMERIC(5) NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    date_submitted TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY(user_id, test_id, origin_wl_id),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);

CREATE INDEX ON eg_whitelabel_client_user_global_ranking(test_id);
'''

'''
This table is for storing the data of tests that are deleted for tracking the user activity.
Columns:
    • origin_wl_id : Represents whitelabel client id
    • user_id : Represents ID of user who perform any activity
    • event_code : Represent code of activity
        >> 1: For deleting tests.
        >> 2: For importing packages from database.
        >> 3: For unsubscribing packages.
        >> 4: For deleting user.
        >> 5: For Updating user.
            Following numbers represents the entity which is to be updated an it will be stored in DB like this {'action':<updated entity message>}.
            > 1 : Email_id
            > 2 : Phone no.
            > 3 : Reset Password
            > 4 : Both Email_id and Phone no.
            > 5 : Access Level
        >> 6: For enabling T+2
        >> 7: For deactivating T+2
        >> 8: For delete live class
        >> 9: For delete live class course
        >> 10: For delete allotted coupons from global user
        >> 11: For deleting video 
        >> 12: For deleting video course
        >> 13: For deleting ebook
        >> 14: For deleting ebook course
            
    • event_id : Represents ID of current event.
        >> In the case of bulk import event_id will be 0 if we import all exams.
        >> In case of enabling T+2 event_id will be the id of the newly created relationship.
        >> In case of delete live class, event_id will be the relevent course_id
        >> In case of delete live class course, event_id will be the relevent l2_id
        >> In case of delete video, event_id will be the relevent course_id
        >> In case of delete video course, event_id will be the relevent l2_id
        >> In case of delete ebook, event_id will be the relevent course_id
        >> In case of delete ebook course, event_id will be the relevent l2_id
        >> In case of delete allotted coupons from global user, event_id will be the current batch_id
    • event_meta : It is a dictionary that will store additional information related to the event.
    • date_created : The time at which the user perform any activity at the test
'''
eg_generic_event_tracking = '''
CREATE TABLE eg_generic_event_tracking (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    event_code INTEGER NOT NULL,
    event_id INTEGER NOT NULL,
    event_meta TEXT,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
This table will be used to store multiple types of transactions including onboarding amount.
Columns:
    • origin_wl_id            : Whitelabel client ID.
    • transaction_type        : Specifies the purpose of the transaction and holds numeric codes, each corresponding to the payemnt associated with distinct features-
        >> 1: Sub-admin Access Role.
        >> 2: Live Classes.
        >> 3: App Theme Customisation.
        >> 4: Signup Form Customisation
        >> 5: YouTube Livestream.
        >> 6: Affiliated Dashboard.
        >> 7: Template
        >> 8: Live Editor (customization)
        >> 9: Template + Live Editor
        >> 13: Certificate Generation
        >> 14: Video Course.
        >> 16: Common transaction type for all other add-ons
        >> 17: E-Library
        >> 18: Chatgpt
    • transaction_amout       : Amount of the transaction.
    • date_created            : Date of the transaction.
    • feature_expiry_date     : Expiry date for the feature.
    • transaction_meta  : This column holds the meta data about transaction
    NOTE: The expiry_date is currently applicable only for Live Classes payments (transaction type 2).
'''
eg_global_user_transaction = '''
CREATE TABLE eg_global_user_transaction (
    ID SERIAL NOT NULL, 
    origin_wl_id INTEGER NOT NULL,
    transaction_type INTEGER NOT NULL,
    transaction_amount NUMERIC(10, 2) NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    feature_expiry_date TIMESTAMP WITH TIME ZONE,
    user_id INTEGER NULL,
    txnid VARCHAR(255) UNIQUE NULL,
    gateway_txnid VARCHAR(255) UNIQUE NULL,
    gateway_type VARCHAR(10) NULL,
    transaction_meta TEXT,
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Holds the analytics of ebooks
    • ebook_id                        : Stored the id of ebook id stored in eg_ebook_courses_dropbox_ebooks
    • user_id                         : Stored the id of user who download the ebook
    • date_created                    : Time at which user download the ebook course
    • origin_wl_id                    : whitelabel client id to which the above user_id belongs
'''
eg_dropbox_ebook_analytics = '''
CREATE TABLE eg_dropbox_ebook_analytics (
    ID SERIAL NOT NULL,
    ebook_id INTEGER NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    xda_device_id  INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
    FOREIGN KEY (ebook_id) REFERENCES eg_ebook_courses_dropbox_ebooks(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

'''
Table : eg_whitelabel_add_on_payment_temp_session is used to store the temporary sessions of transactions which were not proceded to completion
 • origin_wl_id      : whitelabel client id to which the above user_id belongs
 • user_id           : Stored the id of user
 • add_on_type       : holds the integer value for transaction type
                        >> 7 : Template 
                        >> 8 : Live editor
                        >> 9 : Template + Live Editor
 • txnid             : Local transaction id for edugorilla shared to users
 • gateway_txnid     : Payment gateway transaction id that may be required for any verification purpose
 • gateway_type      : Name of payment gateway used
 • amount            : Price for the template or customisation
 • transaction_meta  : This column holds the meta data about transaction
'''
eg_whitelabel_add_on_payment_temp_session = '''
    CREATE TABLE eg_whitelabel_add_on_payment_temp_session (
        ID SERIAL NOT NULL,
        origin_wl_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        add_on_type INTEGER NOT NULL,
        txnid VARCHAR(255) UNIQUE NOT NULL,
        gateway_txnid VARCHAR(255) UNIQUE NOT NULL,
        gateway_type VARCHAR(10) NOT NULL,
        amount NUMERIC(8, 2) NOT NULL,
        date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
        transaction_meta TEXT,
        PRIMARY KEY(ID),
        FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
    );
'''

'''
Table eg_test_evaluation_queue stores data related to test evaluations request. The presence of a row in this table indicates that the corresponding test is yet to be evaluated.
• user_id           : Stored the id of user
• client_id         : whitelabel client id to which the above test_id belongs
• test_id           : Stored the id of test for which the evaluation is to be done
• test_json         : Stored the json data of test
• remarks           : Stored the remarks of test evaluation if any
• is_evaluating     : Stored the status of test evaluation (True: Test is being evaluated by the worker, NULL: Test is not being evaluated)
'''
eg_test_evaluation_queue = '''
CREATE TABLE eg_test_evaluation_queue (
    ID SERIAL NOT NULL,
    user_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    test_json TEXT NOT NULL,
    remarks TEXT,
    is_evaluating BOOLEAN,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY(ID),
    FOREIGN KEY (client_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (test_id) REFERENCES eg_tests(ID)
);
'''
################################################################################################################


def getRandomPassword():
    pwd = "%s%s" % (random.randint(1000, 9999), random.randint(1000, 9999))
    return hash_pass(pwd)[:10]

def getHomepageSlider():
    # For key "homepage_slider" in table "eg_whitelabel_client_meta"
    data = [
        {
            'title': 'Get Free Tests!',
            'descr': 'Take a leap in your career by unlocking an extensive collection of test series covering the top exams of India. All this for free!',
            'img': '/static/images/Image1_wl.png'
        },
        {
            'title': 'Solutions Offered!',
            'descr': 'Not just correct answers get a detailed explanation of all the questions. You can re-attempt the tests and work upon your weak areas. In addition, our interactive forum will provide you the platform to discuss all the typical questions.',
            'img': '/static/images/Image2_wl.png'
        },
        {
            'title': 'No compromise with Quality!',
            'descr': 'We believe that it’s not just enough to aim you must hit your target. That’s why we bring the best quality tests thoroughly designed and tested by IIT-IIM alumni.',
            'img': '/static/images/Image3.png'
        }
    ]
    return escape.json_encode(data)

def getHomepageBanner(brand_name):
    # For key "homepage_banner" in table "eg_whitelabel_client_meta"
    data = {
        'title': 'PERSONALIZED PERFORMANCE ANALYSIS',
        'descr': 'Get Personalized Learning Outcomes for everyone. An in-depth performance analysis, where you can know your strong and weak points, your all India rank, your state rank etc. You will also get a virtual tutor who is completely dedicated to bringing out the best in you. It will prioritize your concepts, chapters, topics, and questions through machine learning.\nGet this innovative learning experience only on %s Test Series!!' % brand_name,
        'img': '/static/images/Image4_wl.png'
    }
    return escape.json_encode(data)

def getHomepageMasthead():
    # For key "homepage_masthead" in table "eg_whitelabel_client_meta"
    data = {
        'tagline': 'SAVE YOUR STUDY TIME UPTO 40%',
        'background': ["c92627", "f8693d"],
        'usm_so': '1',              # User Metric Show Original
        'usm_cceg': 0,              # User Metric Current Count EduGorilla
        'show_actv_key': '1',       # Show Activation Key
        'show_banner': '1'          # Show banner (it was given because when offer is not running, then without banner interface looks bad)
    }
    return escape.json_encode(data)

def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]

async def addMainTables(pool):
    async with pool.acquire() as connection:
        async with connection.transaction():
            await connection.execute(eg_global_users)
            await connection.execute(eg_global_user_customer_success_representative_assigned_clients)
            await connection.execute(eg_whitelabel_clients)
            await connection.execute(eg_whitelabel_client_meta)
            await connection.execute(eg_whitelabel_client_features)
            await connection.execute(eg_exams)
            await connection.execute(eg_sections)
            await connection.execute(eg_tests)
            await connection.execute(eg_test_meta)
            await connection.execute(eg_topic_wise_test_configuration_blue_print)
            await connection.execute(eg_exam_packages)
            await connection.execute(eg_l3_id_package_map)
            await connection.execute(eg_coupon_groups)
            await connection.execute(eg_coupongroup_package_map)
            await connection.execute(eg_school_fees)
            await connection.execute(eg_notifications)
            await connection.execute(eg_notification_messages)
            await connection.execute(eg_coupon_group_payment_temp_session)
            await connection.execute(eg_coupon_group_payments)
            await connection.execute(eg_current_news)
            await connection.execute(eg_current_news_categories)
            await connection.execute(eg_current_news_meta)
            await connection.execute(eg_current_news_l0_id_map)
            await connection.execute(eg_current_affairs)
            await connection.execute(eg_cached_data_per_portal)
            await connection.execute(eg_all_imports)
            await connection.execute(eg_xda_devices)
            await connection.execute(eg_googleplay_dev_accounts)
            await connection.execute(eg_android_app_packages)
            await connection.execute(eg_android_app_package_versions)
            await connection.execute(eg_android_app_exam_packages)
            await connection.execute(eg_android_app_metrics)
            await connection.execute(eg_exams_tag_name)
            await connection.execute(eg_exams_tag_name_mapping)
            await connection.execute(eg_l3_tags)
            await connection.execute(eg_l3_tag_name_mapping)
            await connection.execute(eg_cron_services)
            await connection.execute(eg_cron_services_log)
            await connection.execute(eg_firebase_android_activity)
            await connection.execute(eg_firebase_notification_data)
            await connection.execute(eg_firebase_notification_log)
            await connection.execute(eg_temp_test_to_solve_passage_conflict)
            await connection.execute(eg_global_question_tags)
            await connection.execute(eg_tracking_global_question_tags_article)
            await connection.execute(eg_l2_id_global_question_tags_mapping)
            await connection.execute(eg_global_tracking_allot_new_coupons)
            await connection.execute(eg_analytics_l2_exam_rating)
            await connection.execute(eg_tracking_exams_add_update)
            await connection.execute(eg_tracking_student_leads)
            await connection.execute(eg_tracking_whitelabel_allowed_features_toggle)
            await connection.execute(eg_l1_user_mapping)
            await connection.execute(eg_l2_user_mapping)
            await connection.execute(eg_exams_calendar)
            await connection.execute(eg_tracking_exams_calendar)
            await connection.execute(eg_tracking_exams_reordering)
            await connection.execute(eg_tracking_testseries_book_project_activities)
            await connection.execute(eg_tracking_l2_single_page_details)
            await connection.execute(eg_tracking_question_deletion)
            await connection.execute(eg_tracking_test_visibility_and_pricing_update)
            await connection.execute(eg_tracking_activate_all_tests)
            await connection.execute(eg_dtc_question_origin_source)
            await connection.execute(eg_user_tracking_for_update_solution)
            await connection.execute(eg_analytics_android_app_rating)
            await connection.execute(eg_analytics_android_app_crashes)
            await connection.execute(eg_analytics_android_app_installs)
            await connection.execute(eg_analytics_freshdesk_ticket_status)
            await connection.execute(eg_book_details)
            await connection.execute(eg_book_data)
            await connection.execute(eg_book_id_and_exam_id_mapping)
            await connection.execute(eg_book_queue)
            await connection.execute(eg_book_chapter_quality_check_tracking)
            await connection.execute(eg_quizes)
            await connection.execute(eg_quiz_meta)
            await connection.execute(eg_quiz_used_question)
            await connection.execute(eg_generated_quiz_ids_data)
            await connection.execute(eg_l2_exam_article_data)
            await connection.execute(eg_global_question_tag_mapping)
            await connection.execute(eg_fcm_project_id_server_key_mapping)
            await connection.execute(eg_general_configurations_data)
            await connection.execute(eg_zoom_accounts_pool)
            await connection.execute(eg_zoom_scheduled_live_classes)
            await connection.execute(eg_zoom_scheduled_class_attendee_data)
            await connection.execute(eg_live_class_courses)
            await connection.execute(eg_video_courses)
            await connection.execute(eg_video_courses_dropbox_videos)
            await connection.execute(eg_video_id_global_question_tags_mapping)
            await connection.execute(eg_video_course_and_video_mapping)
            await connection.execute(eg_ebook_courses)
            await connection.execute(eg_ebook_courses_dropbox_ebooks)
            await connection.execute(eg_ebook_course_and_ebook_mapping)
            await connection.execute(eg_dropbox_video_play_analytics)
            await connection.execute(eg_whitelabel_client_user_global_ranking)
            await connection.execute(eg_apple_inapp_purchase_products)
            await connection.execute(eg_generic_event_tracking)
            await connection.execute(eg_client_deals_for_post_sales)
            await connection.execute(eg_client_post_sales_transactions)
            await connection.execute(eg_apple_ios_app_live)
            await connection.execute(eg_zoom_live_class_recorded_video_play_analytics)
            await connection.execute(eg_test_evaluation_queue)

            # Insert all possible xda device name to eg_xda_devices
            q = "INSERT INTO eg_xda_devices(device_name) VALUES($1);"
            xda_devices = [['android'], ['web_desktop'], ['web_mobile'], ['sso'], ['unknown_device']]
            await connection.executemany(q, xda_devices)

            # Insert additional_users into to eg_general_configurations_data
            additional_users = [
                {
                    'user_name': 'Admin2',
                    'user_email': 'admin2@testseries.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '1234567897',
                    'access_level': 4,
                    'allow_to_activate_all_tests': False
                },
                {
                    'user_name': 'Android Supports',
                    'user_email': 'androidsupports@learningsolutions.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '1234567896',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'iOS Demo Support',
                    'user_email': 'iosdemosupport@testseries.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '1200567899',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'EducationDemo',
                    'user_email': 'educationdemo@education.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0008121997',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Smart Learning',
                    'user_email': 'smartlearning@learn.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0008121996',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Advance Education',
                    'user_email': 'demoadvanceeducation@education.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '1324981237',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'EduSphere Demo',
                    'user_email': 'edusphere@sphere.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '2324981237',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Education Mantra',
                    'user_email': 'educationmantra@mantra.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '2207009999',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'E-education',
                    'user_email': 'edueducation@edu.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '2207008888',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Insight Box',
                    'user_email': 'insightbox@insight.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0030101995',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Vision Box',
                    'user_email': 'visionbox@vision.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0030101994',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Wisdom Vault',
                    'user_email': 'wisdomvault@wisdom.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0030101993',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    'user_name': 'Clarity Cube',
                    'user_email': 'claritycube@clarity.com',
                    'user_pass': getRandomPassword(),
                    'user_phone': '0030101992',
                    'access_level': 9,
                    'allow_to_activate_all_tests': True
                },
                {
                    "user_name": "Visionary Academy",
                    "user_email": "visionaryacademy@academy.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "3564893156",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "Gravity Learning",
                    "user_email": "learninggravity@gravitylearning.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "1234971993",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "Brain Hub Media",
                    "user_email": "928nFW@brainhubmedia.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "0038141994",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "Art of Study",
                    "user_email": "E73YK8@artofstudy.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "0035101684",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "New Android User 1",
                    "user_email": "ajeymishra29@gmail.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "1111220799",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "New Android User 2",
                    "user_email": "kavidhami2024@gmail.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "1111230899",
                    "access_level": 9,
                    "allow_to_activate_all_tests": True
                },
                {
                    "user_name": "IOS demo user",
                    "user_email": "iosdemouser@testseries.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "1111239099",
                    "access_level": 9,
                    "allow_to_activate_all_tests": False
                },
                {
                    "user_name": "Shashwat Vikram",
                    "user_email": "shashwat@edugorilla.com",
                    "user_pass": getRandomPassword(),
                    "user_phone": "9088298044",
                    "access_level": 4,
                    "allow_to_activate_all_tests": False
                }
            ]
            q = '''
                INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                VALUES($1, $2);
                '''
            await connection.execute(q, 'additional_users', escape.json_encode(additional_users))

            # Insert supported_currency_mapping into to eg_general_configurations_data
            supported_currency_mapping = {
                '1' : {
                    'name' : 'Indian Rupee',
                    'code' : 'INR',
                    'symbol' : '₹',
                    'exchange_rate' : 1
                },
                '2' : {
                    'name' : 'United States Dollar',
                    'code' : 'USD',
                    'symbol' : '$',
                    'exchange_rate' : 82.78
                },
                '3' : {
                    'name' : 'European Euro',
                    'code' : 'EUR',
                    'symbol' : '€',
                    'exchange_rate' : 89.35
                },
                '4' : {
                    'name' : 'United Arab Emirates Dirham',
                    'code' : 'AED',
                    'symbol' : 'د.إ',
                    'exchange_rate' : 22.5
                },
                '5' : {
                    'name': 'British pound sterling',
                    'code': 'GBP',
                    'symbol': '£',
                    'exchange_rate': 102.48
                }
            }
            q = "INSERT INTO eg_general_configurations_data(meta_key, meta_value) VALUES($1, $2);"
            await connection.execute(q, 'supported_currency_mapping', escape.json_encode(supported_currency_mapping))

async def addWhiteLabelClient(pool, affiliate_id, brand_name, domain, fqdn, api_key, cookie_domain, default_user_details, add_default_user=False):
    if not brand_name:
        print("@@ brand_name cannot be empty @@")
        return
    # meta values
    meta = [
            # [meta_key, meta_value, auto_load]
            ['homepage_title', '', True],
            ['name_brand', brand_name, True],
            ['name_registered', 'Testing', True],
            ['contact_no', '1234567890', True],
            ['contact_email', 'test@example.com', True],
            ['logo_header', '', True],
            ['logo_footer', '', None],
            ['logo_favicon', '', True],
            ['url_about_us', '', None],
            ['url_contact_us', '', None],
            ['url_blog', '', None],
            ['url_advertise_with_us', '', None],
            ['android_main_app_url', '', True],
            ['url_facebook', '', None],
            ['url_twitter', '', None],
            ['url_youtube', '', None],
            ['url_linkedin', '', None],
            ['url_instagram', '', None],
            ['payu_merchant_key', '', None],
            ['payu_salt', '', None],
            ['homepage_slider', getHomepageSlider(), True],
            ['homepage_banner', getHomepageBanner(brand_name), True],
            ['homepage_masthead', getHomepageMasthead(), True],
            ['seo_google_analytics_id', '', True],
            ['social_login_fb_app_id', '', True],
            ['social_login_fb_secret', '', None],
            ['social_login_fb_version', '', True],
            ['social_login_google_cl_id', '', True],
            ['json_owner_details', escape.json_encode({
                'name': '',
                'numbers': ['', ''],
                'emails': ['', ''],
                'address': '',
                'birthday': ''
            }), None],
            # The coupon groups used below are the standard coupon groups created for priviledged client
            ['coupon_group_prices', escape.json_encode({'12': 499, '9': 199, '51': 399, '140': 599, '43': 599, '11': 99, '10': 699, '49': 149, '50': 249, '45': 199}), None]
    ]
    '''
    Apart from the above mentioned DB meta keys for the client, there are other keys which are not needed to be present in the memory.
    Right now the architecture doesn't supports them to not get loaded into memory, but ones the table "eg_whitelabel_client_meta" is updated
    to have the "autoload" column, the below meta keys would get "autoload" value to be false
            • client_onboard_amount
              The amount of rupees paid by client at the time of onboarding
              (this value is exclusive of GST)
            • custom_header_color_code
              Custom header color code to change the portal header color
    '''

    async with pool.acquire() as connection:
        async with connection.transaction():
            #=================================
            # Update primary tables
            q = "INSERT INTO eg_whitelabel_clients(api_key, domain, fqdn, affiliate_id, cookie_domain) VALUES($1, $2, $3, $4, $5) RETURNING ID;"
            eg_hosttable_prefix = await connection.fetchval(q, api_key, domain, fqdn, affiliate_id, cookie_domain)
            # Update meta with client id
            for x in meta: x.append(eg_hosttable_prefix)
            q = "INSERT INTO eg_whitelabel_client_meta(meta_key, meta_value, auto_load, client_id) VALUES($1, $2, $3, $4);"
            await connection.executemany(q, meta)
            #=================================
            # Create remaining tables
            await connection.execute(eg_exam_subscription % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_section_subscription % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_test_subscription % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_users % eg_hosttable_prefix)
            await connection.execute(eg_usermeta % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_exam_package_wl_client % eg_hosttable_prefix)
            await connection.execute(eg_login_session % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_test_session % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_user_report % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_report_question % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_ranker % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_coupons % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_payment_temp_session % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_payment_transactions % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_user_id_package_map % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_signup_temp_session % eg_hosttable_prefix)
            await connection.execute(eg_offline_payment_session % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_user_groups % eg_hosttable_prefix)
            await connection.execute(eg_test_schedules % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_test_schedule_l5_map % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_classroom_assistance_open_test % eg_hosttable_prefix)
            await connection.execute(eg_group_user_map % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_offers % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_offer_package_map % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_quiz_session % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_quiz_report % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_quiz_ranker % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_question_input_analytics % (eg_hosttable_prefix, eg_hosttable_prefix))
            # Here we are indexing the columns "user_id" and "test_id" only for the priviledged client to reduce the execution time.
            if eg_hosttable_prefix == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                eg_question_input_analytics_indexing_q = '''
                    CREATE INDEX ON eg_%s_question_input_analytics(user_id);
                    CREATE INDEX ON eg_%s_question_input_analytics(test_id);
                    CREATE INDEX ON eg_%s_question_input_analytics(date_created);
                    '''
                await connection.execute(eg_question_input_analytics_indexing_q % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_question_quality_check_tracking % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            # Here we are indexing the columns "qc_date" and "qc_review_date" only for the priviledged client to reduce the execution time.
            if eg_hosttable_prefix == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                eg_question_quality_check_tracking_indexing_q = '''
                    CREATE INDEX ON eg_%s_question_quality_check_tracking(qc_date);
                    CREATE INDEX ON eg_%s_question_quality_check_tracking(qc_review_date);
                    CREATE INDEX ON eg_%s_question_quality_check_tracking(status);
                    '''
                await connection.execute(eg_question_quality_check_tracking_indexing_q % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_question_question_pass_tracking % (eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix))
            # Here we are indexing the columns "qp_date" and "qp_review_fail_date" only for the priviledged client to reduce the execution time.
            if eg_hosttable_prefix == int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                eg_question_question_pass_tracking_indexing_q = '''
                    CREATE INDEX ON eg_%s_question_question_pass_tracking(qp_date);
                    CREATE INDEX ON eg_%s_question_question_pass_tracking(qp_review_fail_date);
                    '''
                await connection.execute(eg_question_question_pass_tracking_indexing_q % (eg_hosttable_prefix, eg_hosttable_prefix))
            await connection.execute(eg_user_fcm_token_mapping % (eg_hosttable_prefix, eg_hosttable_prefix))
            #=================================

            if add_default_user:
                user = {
                    'user_name': 'Admin',
                    'user_email': 'admin@%s' % domain,
                    'user_pass': getRandomPassword(),
                    'user_phone': '1234567890',
                    'access_level': 4
                }

                if default_user_details:
                    user['user_email'] = default_user_details['user_email']
                    user['user_pass'] = default_user_details['user_pass']
                    user['user_phone'] = default_user_details['user_phone']

                q = 'SELECT ID FROM eg_xda_devices WHERE device_name=$1;'
                xda_device_id = await connection.fetchval(q, 'web_desktop')
                await createUser(connection, user, xda_device_id, eg_hosttable_prefix)

                q = 'SELECT meta_value FROM eg_general_configurations_data where meta_key = $1;'
                additional_users = await connection.fetchval(q, 'additional_users')
                additional_users = escape.json_decode(additional_users)
                for additional_user in additional_users:
                    await createUser(connection, additional_user, xda_device_id, eg_hosttable_prefix)
                print('Admin Email   :', user['user_email'])
                print('Admin Password:', user['user_pass'])

    # Update to upstream broadcaster, to get all appservers in sync with the new client
    # Also the above DB session should be closed, before the changes are broadcasted so that they are visible when DB call happens within the app server
    payload = {
        'eg_hosttable_prefix': eg_hosttable_prefix,
        'action': 'update_origin_wl_id'
    }
    agent_url = 'http://localhost:%s/broadcast_update' % getenv('BROADCAST_AGENT_PORT')
    print('>> Updating upstream broadcaster')
    async with aiohttp.ClientSession() as session:
        resp = await session.post(agent_url, data=payload)
        if resp.status == 200:
            print('>> Successfully updated broadcaster')
        else:
            print('## Error Updating the broadcaster. ERR CODE:', resp.status)
            raise Exception

# function for create new user
async def createUser(connection, user, xda_device_id, eg_hosttable_prefix) :
    q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;" % eg_hosttable_prefix
    user_id = await connection.fetchval(q, user['user_name'], user['user_email'], hash_pass(user['user_pass']), user['user_phone'], user['access_level'], xda_device_id, None)
    q = '''
        INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
        VALUES ($1, 'city', ''),
                ($1, 'state', ''),
                ($1, 'qualification', '_ _ _'),
                ($1, 'coi', '[]'),
                ($1, 'profile_pic', '');
        ''' % eg_hosttable_prefix
    await connection.execute(q, user_id)

    if user.get('allow_to_activate_all_tests'):
        gateway_type = '-'
        amount = 0
        xda_device_id = 2
        package_id = 1164       # 1 year PT_6 type package
        q = '''
            SELECT meta_value
            FROM eg_whitelabel_client_meta
            WHERE client_id = $1 AND meta_key = $2;
            '''
        brand_name = await connection.fetchval(q, eg_hosttable_prefix, 'name_brand')
        brand_prefix = 'EG'
        if brand_name and eg_hosttable_prefix != int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
            brand_prefix = brand_name[0:2].upper()
        txnid = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))
        q = '''
            INSERT INTO eg_%s_payment_transactions
                (user_id, package_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING ID;
            ''' % eg_hosttable_prefix
        transaction_id = await connection.fetchval(q, user_id, package_id, txnid, txnid, gateway_type, amount, xda_device_id)

        q = '''
            INSERT INTO eg_%s_user_id_package_map
                (user_id, package_id, transaction_id)
            VALUES ($1, $2, $3);
            ''' % eg_hosttable_prefix
        await connection.execute(q, user_id, package_id, transaction_id)

async def main(PG_CONFIG, brand_name, domain, default_user_details):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=2)
    if 0:
        await addMainTables(pool)
    else:
        '''
        Important instructions:
            1. For "https" & only "www" domains, "fqdn" needs to be updated
               Also notice that there is no slash at end of URL. And features that utilize this value depend on its absence.
            2. "brand_name" is used to auto generate the right default content that will get placed in banner
        '''
        api_key = uuid4().hex
        affiliate_id = 1
        fqdn = "https://%s" % domain
        # Domain is exclusively set by default because while accessing the webpage from 'www', if user switched to 'non-www', its cookie will become in-accessible.
        # This occasionally happens, when user was using 'www' and after payment got redirected back to 'non-www' as the fqdn was without 'www'.
        # Hence login / signup can get fragmented, as cookie won't be accessible, if the cookie domain is not set by appending '.'
        cookie_domain = '.' + domain
        await addWhiteLabelClient(pool, affiliate_id, brand_name, domain, fqdn, api_key, cookie_domain, default_user_details, add_default_user=True)


import asyncio
import asyncpg
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
from uuid import uuid4
from hashlib import sha256
import random
import aiohttp
from tornado.web import escape
dotenv_path = join(dirname(__file__), '../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


if __name__ == '__main__':
    if len(sys.argv) == 6:
        brand_name = sys.argv[1]
        domain_name = sys.argv[2]
        default_user_details = {
            'user_email': sys.argv[3],
            'user_pass': sys.argv[4],
            'user_phone': sys.argv[5]
        }
    else:
        brand_name = ""
        domain_name = "192.168.10.175:8001"
        default_user_details = None

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(PG_CONFIG, brand_name, domain_name, default_user_details))
