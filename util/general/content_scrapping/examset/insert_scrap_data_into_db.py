import os, json
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
from tornado.web import escape
from bs4 import BeautifulSoup
import requests, re
import cv2
import numpy as np
import base64
import time

dotenv_path = os.path.join(os.path.dirname(__file__), '../../../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])
BASE_URL = os.getenv('HOME_URL')

def hasBlackAndWhiteImage(grayscale_image, threshold=200):
    unique_values = np.unique(grayscale_image)
    return all(value < threshold or value > 255 - threshold for value in unique_values)

def removeBackground(base64_image):
    '''
    This block of code used to remove background of an image. This function take argument as a base64 image string and return base64 image string.
    Note:- This code skip those images which background have colored instead of black and white.
    '''
    decoded_image = base64.b64decode(base64_image.split(",")[1])
    file_bytes = np.asarray(bytearray(decoded_image), dtype=np.uint8)
    im = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    grayscale = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    # Skip those images which have not black and white
    if not hasBlackAndWhiteImage(grayscale):
        # Return the original image without any processing
        _, encoded_original = cv2.imencode(".png", im)
        base64_original = base64.b64encode(encoded_original).decode("utf-8")
        return 'data:image/png;base64,' + base64_original

    _, mask = cv2.threshold(grayscale, 200, 255, cv2.THRESH_BINARY_INV)
    mask_inv = cv2.bitwise_not(mask)
    im[mask_inv > 0] = [255, 255, 255]
    _, encoded_image = cv2.imencode(".png", im)
    base64_output = base64.b64encode(encoded_image).decode("utf-8")
    return ('data:image/png;base64,' + base64_output)

def updateSrcImage(soup):
    for img_tag in soup:
        if 'src' not in img_tag.attrs:
            continue
        if not img_tag['src'].startswith('data:image'):
            continue
        img_tag['src'] = removeBackground(img_tag['src'])

async def getEgUserCookie():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value FROM eg_general_configurations_data
            WHERE meta_key = 'additional_user_auto_update_script'
            '''
        additional_user_auto_update_script = await connection.fetchval(q)
    if not additional_user_auto_update_script:
        print('Additional user is not created for auto update script')
        return

    additional_user_auto_update_script = escape.json_decode(additional_user_auto_update_script)
    username = additional_user_auto_update_script['user_email']
    password = additional_user_auto_update_script['user_pass']
    request_url = "%s/api/v1/auth/login" % BASE_URL
    data = '{"username":"%s","password":"%s"}' %(username, password)
    async with aiohttp.ClientSession() as session:
        res = await session.post(request_url, data=data)
        for cookie_header in res.headers.getall('Set-Cookie'):
            eg_user_cookie_val = re.findall('eg_user=(.*?);', cookie_header)
            if eg_user_cookie_val:
                break
    if len(eg_user_cookie_val):
        return eg_user_cookie_val[0].replace('"','')

async def main():
    L0 = 520
    L1 = 299
    L2 = 300
    L3 = 83635
    lang_supported = '1'

    user_cookie = await getEgUserCookie()

    bio_class_XII = ["Reproduction in Organisms", "Sexual Reproduction in Flowering Plants Set 2", "Sexual Reproduction in Flowering Plants Set 1", "Human Reproduction Set 2", "Human Reproduction Set 1", "Reproductive Health", "Principles of Inheritance and Variation Set 2", "Principles of Inheritance and Variation Set 1", "Molecular Basis of Inheritance Set 2", "Molecular Basis of Inheritance Set 1", "Evolution Set 2", "Evolution Set 1", "Human Health and Diseases Set 2", "Human Health and Diseases", "Strategies for Enhancement in Food Production", "Microbes in Human Welfare", "Biotechnology Principles and Processes", "Biotechnology and Its Applications", "Organisms and Populations", "Ecosystem", "Biodiversity and Conservation", "Environmental Issues Set 2", "Environmental Issues Set 1"]
    bio_class_XI = ["The Living World", "Biological Classification Set 2", "Biological Classification Set 1", "Plant Kingdom Set 2", "Plant Kingdom Set 1", "Animal Kingdom Set 2", "Animal Kingdom Set 1", "Morphology Of Flowering Plants Set 2", "Morphology Of Flowering Plants Set 1", "Anatomy of Flowering Plants", "Structural Organisation in Animals", "Cell - The Unit of Life Set 2", "Cell - The Unit of Life Set 1", "Biomolecules", "Cell Cycle and Cell Division", "Transport In Plants", "Mineral Nutrition", "Photosynthesis in Higher Plants", "Respiration In Plants", "Plant Growth and Development", "Digestion and Absorption", "Breathing and Exchange of Gases", "Body Fluids and Circulation", "Excretory Products and Their Elimination", "Locomotion and Movement", "Neural Control and Coordination", "Chemical Coordination and Integration"]
    chemistry_class_XII = ["Solid State", "Solutions", "Electrochemistry", "Chemical Kinetics", "Surface Chemistry", "General Principles And Processes Of Isolation Of Elements", "P Block Elements", "D And F Block Elements", "Coordination Compounds", "Haloalkanes and Haloarenes", "Alcohols, Phenols And Ethers", "Aldehydes, Ketones And Carboxylic Acids", "Organic Compounds Containing Nitrogen", "Biomolecules", "Polymers", "Chemistry In Everyday Life"]
    chemistry_class_XI = ["Some Basic Concepts Of Chemistry", "Structure Of Atom", "Classification Of Elements And Periodicity In Properties", "Chemical Bonding And Molecular Structure", "States Of Matter Gases And Liquids", "Chemical Thermodynamics", "Equilibrium", "Redox Reactions", "Hydrogen", "S-block Elements (Alkali And Alkaline Earth Metals)", "Some P-block Elements", "Organic Chemistry Some Basic Principles And Techniques", "Hydrocarbons", "Environmental Chemistry"]
    physics_class_XII = ["Electrostatics", "Current Electricity Part 1", "Current Electricity Part 2", "Moving Charges and Magnetism", "Magnetism and Matter", "Electromagnetic Induction and Alternating Currents", "Electromagnetic Waves", "Optics Part 1", "Optics Part 2", "Dual Nature of Matter and Radiation", "Atoms and Nuclei Part 1", "Atoms and Nuclei Part 2", "Semiconductor Electronics Part 1", "Semiconductor Electronics Part 2"]
    physics_class_XI = ["Physical World, Units and Measurements", "Motion in a Straight Line", "Motion in a Plane", "Laws of Motion", "Work, Energy and Power", "System of Particles and Rotational Motion", "Gravitation", "Properties of Matter", "Thermodynamics and Kinetic Theory", "Oscillations", "Waves"]

    test_detail_file_path = 'all_details_for_name.json'
    if not os.path.exists(test_detail_file_path):
        print("Configuration File not exist")
        return

    with open(test_detail_file_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    task_batch = 10
    total_test_created = 0

    for h3_index, test_idx_details in data.items():
        print(h3_index)
        print(test_idx_details[0])

        for test_index in range(0, test_idx_details[1]):
            if total_test_created == task_batch:
                total_test_created = 0
                # When we have inserting test at a same time then server load going to high that's why we sleep 10 min after every 5 test inserting
                time.sleep(600)

            final_test_data = dict()
            final_input_file_path = 'neet/%s/test_%s_%s.json' % ("_".join(data[h3_index][0].split(' ')), h3_index, test_index)
            imorted_file_path_name = 'neet/%s/test_%s_%s_imported.json' % ("_".join(data[h3_index][0].split(' ')), h3_index, test_index)

            if not os.path.exists(final_input_file_path):
                print("%s file Not Exist" % final_input_file_path)
                continue

            with open(final_input_file_path, 'r', encoding='utf-8') as f:
                test_data = json.load(f)
            test_name = test_data['test_name']
            if test_name in bio_class_XII:
                L4 = "83641"
            elif test_name in bio_class_XI:
                L4 = "83640"
            elif test_name in chemistry_class_XII:
                L4 = "83639"
            elif test_name in chemistry_class_XI:
                L4 = "83638"
            elif test_name in physics_class_XII:
                L4 = "83637"
            elif test_name in physics_class_XI:
                L4 = "83636"
            else:
                print("Not valid L4 Id")
                continue
            final_test_data['L0'] = L0
            final_test_data['L1'] = L1
            final_test_data['L2'] = L2
            final_test_data['L3'] = L3
            final_test_data['L4'] = L4
            final_test_data['base_api_url'] = "%s/" % BASE_URL
            final_test_data['user_cookie'] = user_cookie
            final_test_data['L5_name'] = [test_name]
            final_test_data['L4_name'] = [test_name]
            final_test_data['merge_five_opt'] = ['0']
            final_test_data['shuffle_on'] = ['1']
            final_test_data['adding_internal_content_style'] = True
            test_section_data = dict()
            section_prepare_data = dict()
            sec_questions = []
            for index, item in enumerate(test_data['test_data']):
                final_question_data = dict()

                qsoup = BeautifulSoup(item[0], 'html.parser')
                q_html = qsoup.find(class_='floatright')
                if q_html and q_html.string:
                    q_html.string.wrap(qsoup.new_tag('b'))
                # Remove background of an image which is in question.
                q_html_img_tags = qsoup.find_all('img')
                if q_html_img_tags:
                    updateSrcImage(q_html_img_tags)
                # Remove Youtube button and its hyper Link in question.
                y_html = qsoup.find('a', class_='yticon')
                if y_html:
                    y_html.extract()

                # Remove Youtube button and its hyper Link in solution.
                sol_soup = BeautifulSoup(item[2], 'html.parser')
                sol_youtube_element = sol_soup.find('a', class_='yticon')
                if sol_youtube_element:
                    sol_youtube_element.extract()
                # Remove background of an image which is in solution.
                sol_html_img_tags = sol_soup.find_all('img')
                if sol_html_img_tags:
                    updateSrcImage(sol_html_img_tags)

                q_language, qtmpl_status = 1, 0
                final_question_data['max_marks'] = 1
                final_question_data['neg_marks'] = 0
                q_option = []
                correct_option = []
                final_question_data['que'] = dict()
                final_question_data['que'][q_language] = dict()
                option_new = ''
                for option in item[1]:
                    soup = BeautifulSoup(option[0], 'html.parser')
                    label_tag = soup.find('label')
                    if label_tag:
                        label_tag.unwrap()

                    br_tag = soup.find_all('br')
                    if br_tag:
                        br_tag[-1].unwrap()
                    # Remove background of an image which is in option.
                    option_html_img_tags = soup.find_all('img')
                    if option_html_img_tags:
                        updateSrcImage(option_html_img_tags)

                    q_option.append(str(soup))
                    correct_option.append(str(option[1]))
                    option_new += str(soup)
                    qtmpl_status += option[1]

                if item[3] == 2:
                    qtmpl = 'input'
                    correct_option = ""
                    if item[1]:
                        correct_option = (q_option[0].split('Correct Answer:'))[1].strip()
                else:
                    qtmpl = 'single_select'
                final_question_data['que'][q_language] = {
                        "q_option": q_option,
                        "q_string": str(qsoup),
                        "q_answer": {"q_ans": correct_option, "q_exp": str(sol_soup)},
                        "answer_type": qtmpl
                    }
                sec_questions.append(final_question_data)

            section_prepare_data['sec_name'] = dict()
            section_prepare_data['sec_name'][lang_supported] = "Section A"
            section_prepare_data['positiveMarks'] = ['1']
            section_prepare_data['negativeMarks'] = ['0']
            section_prepare_data['sec_questions'] = sec_questions

            test_section_data['lang_supported'] = [lang_supported]
            test_section_data['sectional_timing'] = False
            test_section_data['test_name'] = test_name
            test_section_data['duration'] = 7200
            test_section_data['sections'] = []
            test_section_data['sections'].append(section_prepare_data)
            test_section_data['l1'] = L1
            test_section_data['l2'] = L2
            test_section_data['l3'] = L3
            test_section_data['origin_source'] = "examset"
            
            final_test_data['json_val'] = []
            final_test_data['json_val'].append(escape.json_encode(test_section_data))
            final_test_data['Test_Langs'] = [['1']]

            url = "%s/admin/pluggable_import_from_json" % BASE_URL
            headers = {
                'Content-Type': 'application/json',
                'Cookie': 'eg_user=%s;' % user_cookie
            }
            response = requests.request("POST", url, headers=headers, data=json.dumps(final_test_data))
            if response.status_code == 200:
                os.rename(final_input_file_path, imorted_file_path_name)
                total_test_created += 1
                print("Inserting into the test : ", test_name, response)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())