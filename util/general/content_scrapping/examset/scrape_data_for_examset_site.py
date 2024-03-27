from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.service import Service
import json, time, os
from bs4 import BeautifulSoup

START_TIME = time.time()

class WebScrapper:
    def __init__(self, driver_path, site_url):
        self.driver_path = driver_path
        self.url = site_url
        self.driver = None
        self.options = webdriver.ChromeOptions()
        # self.options.add_argument("--headless")

    def openWebsite(self):
        service = Service(executable_path=self.driver_path)
        self.driver = webdriver.Chrome(service=service, options=self.options)
        self.driver.get(self.url)

    def scrappingData(self):
        # Find all div elements with class 'search-test-parent'
        div_elements = self.driver.find_elements(By.CLASS_NAME, 'search-test-parent')
        scrp_data = dict()

        # Remove adds on site exists
        remove_all_adds = """
            var ins_tags = document.getElementsByTagName('ins');
            for (var i = ins_tags.length - 1; i >= 0; i--) {
                ins_tags[i].style.display = 'none'
            }
            """
        self.driver.execute_script(remove_all_adds)

        '''
        JS logic which converts all background CSS image into base64
            • First we have to check is image present or not.
            • If an image is present on the page then wait until all images do not load using promise.
            • When all images are loaded then convert this tag into base64 image and then this base 64 data image is put in IMG tag for our simplicity.
            • Now finally scrap this prepared HTML.
        ''' 
        conver_all_img_to_base64_script = """
            function convertTagToBase64(tag_selector) {
                return new Promise((resolve, reject) => {
                    tag_selector.style.display = "inline-block";
                    html2canvas(tag_selector, {
                        useCORS: true,
                        logging: true,
                        ignoreElements: (el) => {
                            return el.id === 'ignore';
                        }
                    }).then(canvas => {
                        const base64Image = canvas.toDataURL('image/png');
                        let span_tag = (tag_selector.children)[0]
                        let img_tag = document.createElement('img');
                        img_tag.src = base64Image;
                        tag_selector.replaceChild(img_tag, span_tag);
                        tag_selector.removeAttribute('style');
                        resolve(); // Resolve the promise upon successful conversion
                    }).catch(error => {
                        reject(error); // Reject the promise if an error occurs
                    });
                });
            }

            async function convertSpanToBase64() {
                const tag = document.querySelectorAll('.hscrollenable');
                const promises = [];
                for(i=0; i<tag.length;i++) {
                    /* 
                    In examset site if img present on the question then the HTML like 
                    <div class="hscrollenable"><span class="sprite jee_mains_27_jun_2022_s2_75_a"></span></div>
                    Now here we check if html is present like this then run this otherwise continue.
                    */
                    let children = tag[i].children;
                    if (!children || children.length !== 1) {
                        continue;
                    }
        
                    let span_tag = children[0];
                    if (span_tag.tagName.toLowerCase() !== 'span' || span_tag.textContent.trim() || span_tag.children.length > 0) {
                        continue;
                    }
                    let height = tag[i].getBoundingClientRect().height
                    let width = tag[i].getBoundingClientRect().width
                    if (height === 0) {
                        continue;
                    }
                    tag[i].style.width = `${span_tag.getBoundingClientRect().width}px`;
                    let element = document.querySelector(`.${span_tag.classList[1]}`);
                    let computed_styles = window.getComputedStyle(element, '::after');
                    let background_image = computed_styles.getPropertyValue('background-image');
                    let temp_image = new Image();
                    img_url = background_image.replace(/url\(['"]?(.*?)['"]?\)/i, '$1');
                    temp_image.src = img_url;
                    
                    const image_loaded_promise = new Promise((resolve, reject) => {
                        temp_image.onload = function () {
                            resolve(img_url);
                        };
                        temp_image.onerror = function () {
                            reject(new Error(`Failed to load image: ${img_url}`));
                        };
                    });
            
                    promises.push(image_loaded_promise);
                }
                try {
                    await Promise.all(promises);
                    let canvas_promises = []
                    for (let i = 0; i < tag.length; i++) {
                        let children = tag[i].children;
                        if (!children || children.length !== 1) {
                            continue;
                        }
                        let span_tag = children[0];
                        if (span_tag.tagName.toLowerCase() !== 'span' || span_tag.textContent.trim() || span_tag.children.length > 0) {
                            continue;
                        }
                        let height = tag[i].getBoundingClientRect().height
                        let width = tag[i].getBoundingClientRect().width
                        if (height === 0) {
                            continue;
                        }
                        canvas_promises.push(convertTagToBase64(tag[i]));
                    }
                    await Promise.all(canvas_promises).then((results) => {
                        let all_image_loaded = document.createElement('div');
                        all_image_loaded.id = 'all_image_converted_base64';
                        document.body.appendChild(all_image_loaded);
                    })
                    .catch((error) => {
                        console.error('Promise rejection:', error);
                    });
                } catch (error) {
                    console.error('Error loading images:', error);
                }
            }
            let head = document.getElementsByTagName('head')[0];
            let script = document.createElement('script');
            script.type = 'text/javascript';
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/0.5.0-beta4/html2canvas.min.js';
            script.onload = function() { convertSpanToBase64()};
            head.appendChild(script);
            """

        # Script which get all style of fmath tag
        get_all_styles = """
            var all_style_tags = document.querySelectorAll('style');
            var fmath_styles = '';
            for (var i=0; i < all_style_tags.length; i++) {
                if (all_style_tags[i].innerHTML.includes('fmath')) {
                    fmath_styles += all_style_tags[i].innerHTML;
                }
            }
            return fmath_styles;
            """
        
        # Script to check image present or not
        to_check_img_present_or_not = """
            function checkElements() {
                const elements = document.querySelectorAll('.hscrollenable');
                for (const element of elements) {
                    const childSpanElements = element.querySelectorAll('span.sprite');
                    if (childSpanElements.length === 1) {
                        return true;
                    }
                }
                return false;
            }
            return checkElements();
            """
        for index, div in enumerate(div_elements):
            test_name_list = []
            h3_element = div.find_element(By.TAG_NAME, 'h3')
            sub_index = 0
            while True:
                try:
                    start_fulll_test_btn = self.driver.find_element(By.XPATH, '//*[@id="collapsediv%s%s"]/div[2]/a' % (index, sub_index))
                except:
                    break
                if index not in scrp_data:
                    scrp_data[index] = [h3_element.text, 0]
                test_name_object = '''
                    var heading_text = document.querySelector('a[aria-controls="collapsediv%s%s"] h4.h5').innerText.replace(/\d+\./, '').trim();
                    return heading_text;
                    ''' % (index, sub_index)
                test_name = self.driver.execute_script(test_name_object)
                test_name_list.append(test_name)
                scrp_data[index][1] += 1
                sub_index += 1
            scrp_data[index].append(test_name_list)
        self.closeBrowser()
        with open('scrap_configuration.json', 'w', encoding='utf-8') as f:
            json.dump(scrp_data, f)

        for h3_index, test_idx_details in scrp_data.items():
            print(h3_index)
            for test_index in range(0, test_idx_details[1]):
                print("Scraping data for test ", test_idx_details[2][test_index])
                self.openWebsite()

                self.driver.execute_script(remove_all_adds)
                star_test_script = '''var element = document.evaluate("//*[@id='collapsediv%s%s']//a[contains(@onclick, 'startFullTest(')]", document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue; if (element) element.click();''' % (h3_index, test_index)
                self.driver.execute_script(star_test_script)
                WebDriverWait(self.driver, 10).until(EC.presence_of_element_located((By.XPATH, '/html/body/main/div/div[2]/div[2]/div[2]/div[1]/a')))

                print("Taking Test")
                self.driver.execute_script("finishtest(new PointerEvent('a'));")
                button = self.driver.find_element(By.ID, "yes")
                button.click()
                print("Test is finished and go on report section")

                final_data = []
                self.driver.execute_script(remove_all_adds)
                self.driver.execute_script("reviewtest('1');")
                all_style_fmath = "<style>%s</style>" % self.driver.execute_script(get_all_styles)
                is_image_present = self.driver.execute_script(to_check_img_present_or_not)
                if is_image_present:
                    self.driver.execute_script(conver_all_img_to_base64_script)
                    WebDriverWait(self.driver, 60).until(EC.presence_of_element_located((By.ID, 'all_image_converted_base64')))

                mquestion_element = self.driver.find_element(By.ID, 'mquestion')
                question_html = mquestion_element.get_attribute('innerHTML')
                q_soup = BeautifulSoup(question_html, 'html.parser')
                if q_soup.find('fmath'):
                    question_html = all_style_fmath + question_html

                answer = []
                answers_element = self.driver.find_element(By.ID, 'answers')
                li_elements = answers_element.find_elements(By.TAG_NAME, 'li')
                
                for li_element in li_elements:
                    li_inner_html = li_element.get_attribute('innerHTML')
                    # Parse the HTML using BeautifulSoup
                    opt_soup = BeautifulSoup(li_inner_html, 'html.parser')
                    input_tag = opt_soup.find('input', {'id': 'answerid'})
                    if input_tag:
                        # Remove input tag
                        input_tag.extract()
                        txcorrect_element = opt_soup.find(id='txcorrect')
                        if txcorrect_element:
                            txcorrect_element.extract()
                        your_answer_element = opt_soup.find(string='Your Answer : ')
                        if your_answer_element:
                            your_answer_element.parent.extract()
                        answer.append([str(opt_soup).replace('\n', ''), 1])
                        type_of_qno = 2
                    else:
                        input_tag = opt_soup.find('input', {'name': 'answerid'})
                        right_answar = 0
                        if 'rightanswer' in input_tag.get('class', []):
                            right_answar = 1
                        input_tag.extract()
                        type_of_qno = 1
                        answer.append([str(opt_soup).replace('\n', ''), right_answar])

                solution_html_element = self.driver.find_element(By.ID, 'answerstatus')
                solution_html = solution_html_element.get_attribute('innerHTML')
                sol_soup = BeautifulSoup(solution_html, 'html.parser')
                first_strong_tag = sol_soup.find('strong')
                if first_strong_tag:
                    first_strong_tag.extract()
                # Remove the first element with class 'watermark'
                first_watermark_element = sol_soup.find(class_='watermark')
                if first_watermark_element:
                    first_watermark_element.extract()

                if sol_soup.find('fmath'):
                    sol_soup = all_style_fmath + str(sol_soup)

                final_data.append([question_html.replace('\n', ''), answer, str(sol_soup).replace('\n', ''), type_of_qno])
                
                select_element = self.driver.find_element(By.XPATH, '//select[@aria-label="Go to Question"]')
                question_number_button = len(select_element.find_elements(By.TAG_NAME, 'option')) + 1
                print("Scrapping question 1/%s" % question_number_button)
                # Get the length of question_number_button
                for i in range(2, question_number_button):
                    print("Scrapping question %s/%s" % (i, question_number_button))
                    try:
                        self.driver.execute_script(f"reviewtest('{str(i)}');")
                    except:
                        continue
                    all_style_fmath = "<style>%s</style>" % self.driver.execute_script(get_all_styles)

                    is_image_present = self.driver.execute_script(to_check_img_present_or_not)
                    if is_image_present:
                        self.driver.execute_script(conver_all_img_to_base64_script)
                        WebDriverWait(self.driver, 60).until(EC.presence_of_element_located((By.ID, 'all_image_converted_base64')))

                    is_interval_server_error = self.driver.execute_script('return document.body.children.length')
                    if is_interval_server_error == 1:
                        continue
                    try:
                        mquestion_element = self.driver.find_element(By.ID, 'mquestion')
                    except:
                        continue
                    question_html = mquestion_element.get_attribute('innerHTML')
                    q_soup = BeautifulSoup(question_html, 'html.parser')
                    if q_soup.find('fmath'):
                        question_html = all_style_fmath + question_html

                    answer = []
                    answers_element = self.driver.find_element(By.ID, 'answers')
                    li_elements = answers_element.find_elements(By.TAG_NAME, 'li')
                    
                    for li_element in li_elements:
                        li_inner_html = li_element.get_attribute('innerHTML')
                        # Parse the HTML using BeautifulSoup
                        opt_soup = BeautifulSoup(li_inner_html, 'html.parser')
                        input_tag = opt_soup.find('input', {'id': 'answerid'})
                        if input_tag:
                            input_tag.extract()
                            txcorrect_element = opt_soup.find(id='txcorrect')
                            if txcorrect_element:
                                txcorrect_element.extract()
                            your_answer_element = opt_soup.find(string='Your Answer : ')
                            if your_answer_element:
                                your_answer_element.parent.extract()
                            answer.append([str(opt_soup).replace('\n', ''), 1])
                            type_of_qno = 2
                        else:
                            input_tag = opt_soup.find('input', {'name': 'answerid'})
                            right_answar = 0
                            if 'rightanswer' in input_tag.get('class', []):
                                right_answar = 1
                            input_tag.extract()
                            type_of_qno = 1
                            answer.append([str(opt_soup).replace('\n', ''), right_answar])

                    solution_html_element = self.driver.find_element(By.ID, 'answerstatus')
                    solution_html = solution_html_element.get_attribute('innerHTML')
                    sol_soup = BeautifulSoup(solution_html, 'html.parser')
                    first_strong_tag = sol_soup.find('strong')
                    if first_strong_tag:
                        first_strong_tag.extract()
                    
                    # Remove the first element with class 'watermark'
                    first_watermark_element = sol_soup.find(class_='watermark')
                    if first_watermark_element:
                        first_watermark_element.extract()
                    if sol_soup.find('fmath'):
                        sol_soup = all_style_fmath + str(sol_soup)

                    final_data.append([question_html.replace('\n', ''), answer, str(sol_soup).replace('\n', ''), type_of_qno])
                print("%s tests scrapped successfully!" % test_idx_details[2][test_index])
                final_data_for_test = {
                    'test_name' : test_idx_details[2][test_index],
                    "test_data" : final_data
                }
                chapter_name = '_'.join(test_idx_details[0].split(' '))
                chapter_folder_name = "data/%s" % chapter_name
                if not os.path.exists(chapter_folder_name):
                    os.makedirs(chapter_folder_name)

                with open('%s/test_%s_%s.json' % (chapter_folder_name, h3_index, test_index), 'w', encoding='utf-8') as f:
                    json.dump(final_data_for_test, f)
                self.closeBrowser()

    def closeBrowser(self):
        self.driver.quit()

def main():
    driver_path = 'drivers/chromedriver.exe'
    site_url = 'https://www.examsnet.com/exams/jee-mains-chapterwise-previous-year-questions-online'
    website_opener_closer = WebScrapper(driver_path, site_url)
    website_opener_closer.openWebsite()
    website_opener_closer.scrappingData()
    website_opener_closer.closeBrowser()


if __name__ == "__main__":
    main()
    print("\n\n\n\n")
    end_time = time.time()
    print("end time: %s" % (end_time))
    print("\n")
    print("--- %s seconds ---" % (end_time - START_TIME))