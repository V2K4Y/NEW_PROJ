import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    signup_keys_config = {
        # recruitment.edugorilla.com
        28 : {
            'signup_custom_field_ds' : [
                ['clg_name', 'College Name', 'dropdown', True, ['Amity University Lucknow', 'KIET Group of Institutions, Ghaziabad', 'Other']]
            ]
        },

        # skillio.online
        256 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'Institute Name', 'text', True],
                ['branch', 'Branch', 'text', True],
                ['state', 'State Name', 'default_dropdown', True],
                ['pincode', 'Pincode', 'text', True]
            ]
        },

        #testseries.ambitiousedu.in
        412 : {
            'signup_custom_field_ds' : [
                ['course_enrolled_for', 'Course', 'text', True]
            ]
        },

        # testguruonline.com
        550 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['district', 'District Name', 'default_dropdown', True]
            ]
        },

        # exam.campuscredentials.com
        558 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'Institute', 'dropdown', True, [
                        "TCET - Thakur College Of Engineering and Technology",
                        "A. P. Shah Institute of Technology",
                        "Terna Engineering College",
                        "Terna college of engineering - Nerul",
                        "Terna college of engineering - Osmanabad",
                        "VIVA College",
                        "Pimpri Chinchwad college of Engineering (PCCOE), Pune.",
                        "Datta Meghe College Of Engineering",
                        "Nutan Maharashtra Institute of Engineering and Technology",
                        "Ramrao Adik Institute of Technology",
                        "Thakur Institute of Management Studies, Career Development and Research",
                        "Fr C Rodrigues Institute of Technology",
                        "Padmabhushan VasantDada Patil Pratishthan's College of Engineering",
                        "Vidyavardhini College of Engineering and Technology",
                        "Shree L R Tiwari College of Engineering",
                        "St. Francis Institute of Technology",
                        "M. H. Saboo Siddik College of Engineering",
                        "K. J. Somaiya Institute of Engineering and Information Technology",
                        "Vidyalankar Institute of Technology",
                        "Lokmanya Tilak College of Engineering",
                        "Saraswati College of Engineering,",
                        "St. John College Of Engineering And Management",
                        "SIES Graduate School of Technology",
                        "Pillai College of Engineering, New Panvel",
                        "Theem College of Engineering",
                        "Indira Gandhi College Of Engineering",
                        "Vishwaniketan's Institute of Management Entrepreneurship and Engineering Technology",
                        "Vidyalankar School of Information Technology(VSIT)",
                        "Rizvi College of Engineering",
                        "Rajiv Gandhi Institute of Technology, Mumbai",
                        "D Y Patil College of Engineering Akurdi Pune",
                        "D Y Patil College of Engineering MBA Pune",
                        "Dr. D.Y. Patil Institute of Engineering, Management and Research Pune",
                        "Pimpri Chinchwad College Of Engineering and Research Ravet",
                        "Konkan Gyanpeeth College Of Engineering",
                        "K.C. College of Engineering 2020",
                        "Vidyalankar School of Information Technology",
                        "Bharati Vidyapeeth College of Engineering, Navi Mumbai",
                        "PCCOE - Pimpri Chinchwad College Of Engineering",
                        "Dwarkadas Jivanlal Sanghvi College of Engineering",
                        "MIT College of Engineering",
                        "Pillai HOC College Of Engineering & Technology - Rasayani",
                        "NMIMS - Mukesh Patel School of Technology Management & Engineering, Shirpur",
                        "NMIMS-Mukesh Patel School Of Technology Management & Engineering Mumbai",
                        "Finolex Academy of Management and Technology",
                        "Jayawantrao Sawant College of Engineering - Pune",
                        "SCTR'S Pune Institute of Computer Technology",
                        "R. C. Patel Institute of Technology",
                        "P.E.S. Modern College of Engineering",
                        "Deogiri Institute of Engineering and Management Studies, Aurangabad",
                        "Zeal College of Engineering and Research",
                        "NMIMS - Mukesh Patel School of Technology Management & Engineering, Shirpur - Batch 2023",
                        "NMIMS-Mukesh Patel School Of Technology Management & Engineering Mumbai - Batch 2023",
                        "R. C. Patel Institute of Technology - Batch 2023",
                        "SVKM College Of Engineering And Pharmacy - Batch 2022",
                        "SVKM College Of Engineering And Pharmacy - Batch  2023",
                        "Campus Corners - Batch 2022",
                        "Campus Corners - Batch 2023",
                        "Vishwakarma Institute Of Information Technology",
                        "Marathwada Mitra Mandal's Institute of Technology",
                        "Sanjivani College of Engineering, Kopargaon",
                        "Mahatma Gandhi Mission’s College of Engineering and Technology",
                        "Shri. G. P. M. Degree College of Science and Commerce",
                        "CDAC",
                        "SSBT's COLLEGE of ENGINEERING & TECHNOLOGY",
                        "SVKM College Of Engineering And Pharmacy - Batch 2024",
                        "option_other_as_text_field"
                    ]
                ]
            ]
        },

        # booksmyexams.com
        616 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'Institute Name', 'dropdown', True, ["THE AIM BANK COACHING", "GURUKUL CLASSES", "MY ADMISSION LEAD", "DYNAMIC BIOLOGY CLASSES", "ENGLISH LANGUAGE CENTRE", "CAREER MARG PVT. LTD.", "RCS EDUCATIONAL CONSULTANCY"]]
            ]
        },

        # dishahub.com
        707 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'Institute Name (Optional)', 'text', False],
            ]
        },

        # ugcnettbr.talentblazer.in
        710 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
            ]
        },

        # preparationexams.com
        812 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['city', 'City Name', 'default_dropdown', True]
            ]
        },

        # elearn.dpsfarrukhabad.org
        840 : {
            'signup_custom_field_ds' : [
                ['class_name', 'Class', 'dropdown', True, ["Class VII", "Class VI", "Class V", "Class IV", "Class III", "Class II", "Class I", "UKG", "LKG", "Nursery"]],
                ['mother_name', "Mother's Name", 'text', True],
                ["father_name", "Father's Name", 'text', True]
            ]
        },

        # gyanubhav.in
        851 : {
            'signup_custom_field_ds' : [
                ['certificate_no', 'Income Certificate No./BPL Card No. (Optional)', 'text', False]
            ]
        },

        # eepltest.in
        882 : {
            'signup_custom_field_ds' : [
                ['referral_code', 'Referral Code (Optional)', 'text', False],
            ],
        },
        
        # testseries.collegedunia.com
        886 : {
            'signup_custom_field_ds' : [
                ['city', 'City Name', 'default_dropdown', True],
                ['exam_category', 'Exam Name', 'text', True] 
            ],
        },

        # learnica.co.in
        953 : {
            'signup_custom_field_ds' : [
                ['class_name', 'Class', 'dropdown', True, ["Class 6", "Class 8", "Class 7", "Class 9", "Class 10", "Class 11", "Class 12", "Competitive", "Others"]],
            ]
        },
        
        # educompusoft.com
        967 : {
            'signup_custom_field_ds' : [
                ['coaching_name', 'Coaching Name', 'text', True],
            ]
        },
        
        # exam.ambitiousbaba.com
        978 : {
            'signup_custom_field_ds' : [
                ['exam_category', 'Exam Categories', 'dropdown', True, ["Banking", "SSC", "Railway", "Teaching", "Other"]],
            ]
        },

        # iamnotfailed.com
        1095 : {
            'signup_custom_field_ds' : [
                ['father_name', "Father's Name", 'text', True],
                ['mother_name', "Mother's Name", 'text', True],
                ['qualification', 'Qualification', 'dropdown', True, ["12th", "Graduated ", "Post Graduate", "More"]],
                ['experience', 'Experience', 'dropdown', True, ["0 - 1", "1 - 2", "2 - 3", "3 - 4", "4 - 5", "5 - 6", "6 - 7", "7 - 8", "8 - 9", "9 Or More"]],
                ['parents_occupation', 'Occupations', 'text', True, ["Self Employed", "Government", "Non - Government ", "Politician ", "Other"]],
               
            ]
        },

        # myprepxl.com
        1091 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['city', 'City Name', 'default_dropdown', True],
                ['year_of_passing', 'Year Of Passing', 'text', True],
                ['stream_of_12th', 'Stream Of 12th', 'text', True]
            ]
        },

        # ceqt.in
        1030 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'College/Institute', 'dropdown', True, ["ANU AUSTRALIAN NATIONAL UNIVERSITY", "APF ACE PRO FACTOR", "BOSTON SCHOOL OF BUSINESS", "EDUPSCHOOL", "DLC DAVID LEARNING CENTER", "DUKE BUSINESS SCHOOL", "GSPSD", "HARVARD BUSINESS SCHOOL", "KANPEKI GROUP", "MIT", "MONTANA UNIVERSITY", "PILLAI UNIVERSITY", "RACL", "SYNP Skilled Young Nation Program", "TUA THE UPLEARN ACADEMY", "WHC", "CEQTAB11", "CEQTCD11", "CEQTEF11", "CEQTGH11", "CEQTIJ11", "CEQTKL11", "CEQTMN11", "CEQTOP11", "CEQTQR11", "CEQTST11", "CEQTUV11", "CEQTWX11", "CEQTYZ11", "other"]],
            ]
        },
        
        # gbrl.co.in
        1196 : {
            'signup_custom_field_ds' : [
                ['student_serial_number', 'Student Serial Number', 'text', True],
                ['parent_type', 'Parent Category', 'dropdown', True, ["Father", "Mother"]],
                ['parent_name', 'Parent Name', 'text', True],
                ['address', 'Address', 'text', True],
                ['fees', 'Fees', 'text', True],
                ['fee_receipt_number', 'Fee Receipt Number', 'text', True]
            ]
        },

        # training.we4uindia.com
        1364 : {
            'signup_custom_field_ds' : [
                ['city', 'City Name', 'default_dropdown', True],
                ['qualification', 'Higher Qualification', 'dropdown', True, ["10th", "12th", "Graduated ", "Post Graduate", "Other"]],
                ['adhaar_or_pan', 'Adhaar/PAN', 'text', True]
            ]
        },

        # acadole.com
        1268 : {
            'signup_custom_field_ds' : [
                ['partner_code', 'Partner Code', 'text', True],
                ['promoter_code', 'Promoter Code', 'text', True]
            ]
        },

        # testupacademy.com
        1398 : {
            'signup_custom_field_ds' : [
                ['coaching_code', 'Coaching Code', 'text', True],
            ]
        },

        # thegenius.co.in
        1521 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['district', 'District Name', 'default_dropdown', True],
                ['pincode', 'Pincode', 'text', True]
            ]
        },

        # rightexams.com
        1622 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['city', 'City Name', 'default_dropdown', True],
                ['preference', 'Preference', 'dropdown', True, ["Right Exams", "Social Media", "Rudra Welfare Society Panipat", "option_other_as_text_field"]]
            ]
        },

        #jeeneetcareerkick.in
        1741 : {
            'signup_custom_field_ds' : [
                ['class_name', 'Interested Course', 'dropdown', True, ["JEE", "NEET", 'option_other_as_text_field']],
            ]
        },

        # dishaayodhyaonline.com
        1894 : {
                'signup_custom_field_ds' : [
                    ['father_name', "Father's Name", 'text', True],
                    ['class_name', 'Batch', 'dropdown', True, ["DISHA 7A", "DISHA 7B", "DISHA 7MB", "DISHA 7MG", "DISHA 2B", "DISHA 2G", "DISHA CM", "DISHA CE", "DISHA OL", "DIKSHA 10B", "DIKSHA 10G", "DIKSHA 11B", "DIKSHA 11G", "DIKSHA 2B", "DIKSHA 2G", "DIKSHA 2BB", "DIKSHA 3A", "DIKSHA 3B"]],
                ]
        },

        # knowup.in
        1915 : {
            'signup_custom_field_ds' : [
                ['school_college_name', 'College/Institute', 'dropdown', True, ["ANU AUSTRALIAN NATIONAL UNIVERSITY", "APF ACE PRO FACTOR", "BOSTON SCHOOL OF BUSINESS", "EDUPSCHOOL", "DLC DAVID LEARNING CENTER", "DUKE BUSINESS SCHOOL", "GSPSD", "HARVARD BUSINESS SCHOOL", "KANPEKI GROUP", "MIT", "MONTANA UNIVERSITY", "PILLAI UNIVERSITY", "RACL", "SYNP Skilled Young Nation Program", "TUA THE UPLEARN ACADEMY", "WHC", "CEQTAB11", "CEQTCD11", "CEQTEF11", "CEQTGH11", "CEQTIJ11", "CEQTKL11", "CEQTMN11", "CEQTOP11", "CEQTQR11", "CEQTST11", "CEQTUV11", "CEQTWX11", "CEQTYZ11", "other"]],
            ]
        },

        # cellularacademy.com
        2412 : {
            'signup_custom_field_ds' : [
                ['dob', 'DOB', 'date', True],
                ['qualification', 'Qualification', 'text', True],
                ['location', 'Location', 'text', True]
            ]
        },

        # learning.careerved.com
        2782 : {
            'signup_custom_field_ds' : [
                ['state', 'State Name', 'default_dropdown', True],
                ['city', 'City Name', 'default_dropdown', True]
            ]
        },

        # tarkash.online
        2855 : {
            'signup_custom_field_ds' : [
                ['coaching_name', 'School / Coaching Name', 'text', True],
                ['pincode', 'Pincode', 'text', True]
            ]
        }
    }
    
    signup_form_fields = [
        ["full_name","Full Name","text",True],
        ["email","Email address","text",True],
        ["phone","Phone Number","text",True],
        ["password","Password","text",True],
    ]

    signup_keys_list = [[client_id, 'signup_form_fields', escape.json_encode([*signup_form_fields, *signup_keys_config[client_id]['signup_custom_field_ds']])] for client_id in signup_keys_config]
    signup_feature_key = [[client_id, 'ft_allow_signup_customisation', '1'] for client_id in signup_keys_config]
    signup_config_data = [signup_keys_list, signup_feature_key]
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            for sigup_data_list in signup_config_data:
                q = '''
                    INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                    VALUES ($1, $2, $3)
                    ON CONFLICT (client_id, meta_key) DO UPDATE SET meta_value = $3;
                    '''
                await connection.executemany(q, sigup_data_list)

    print("All data related to existing Signup customisation is inserted in DB.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())