import glob, json, os, six, time
from google.cloud import translate_v2 as Translator
from tqdm import tqdm
from google.auth.exceptions import DefaultCredentialsError
from google.oauth2 import service_account

GOOGLE_CREDENTIAL_JSON_PATH = "corded-layout-144508-9aa37c8596ba.json"
JSON_FOLDER_PATH = "../../static/json/raw_static_content_json/"
REQ_COUNT = 0
CHAR_COUNT = 0
RESET_TIMER = time.time()
# Available language in google translator with lang code
LANGS_CODE = {
    "1": {"lang_code": "en", "lang_name": "English"},
    "2": {"lang_code": "hi", "lang_name": "Hindi"},
    "6": {"lang_code": "bn", "lang_name": "Bengali"},
    "8": {"lang_code": "gu", "lang_name": "Gujrati"},
    "11": {"lang_code": "ml", "lang_name": "Malyalam"},
    "7": {"lang_code": "mr", "lang_name": "Marathi"},
    "12": {"lang_code": "ta", "lang_name": "Tamil"},
    "4": {"lang_code": "te", "lang_name": "Telugu"},
    "13": {"lang_code": "ur", "lang_name": "Urdu"}
}


def translate(text, translate_client, destination_lang):
    """
    Translate your text into given destination language by using google api
    There are some constants are used to handle the api restrictions where api allows:
    Total number of characters per minute: 60,00,000
    Total number of request per minute: 600
    """
    global REQ_COUNT, CHAR_COUNT, RESET_TIMER
    if isinstance(text, six.binary_type):
        text = text.decode('utf-8')
    # Text can also be a sequence of strings, in which case this method
    # will return a sequence of results for each text.
    if (CHAR_COUNT >= 6000000) or (REQ_COUNT >= 600):
            time.sleep(60)
    if (time.time()-RESET_TIMER) >= 60:
        CHAR_COUNT = 0
        REQ_COUNT = 0
        RESET_TIMER = time.time()
    try:
        result = translate_client.translate(text, target_language=destination_lang)
    except:
        print("Please Insure your google translate api is enabled OR \nthis may cause daily quata exceeded: quata will be again refreshed within 24 hours")
        exit()
    CHAR_COUNT += len(text)
    REQ_COUNT += 1
    return result['translatedText']


def translateJsonFiles(lang_code):
    """
    This function is to translate the json file into given language code.
    Language code should in numbers string format like("1" for english)
    """
    # translator object
    try:
        credential = service_account.Credentials.from_service_account_file(GOOGLE_CREDENTIAL_JSON_PATH)
        translate_client = Translator.Client(credentials=credential)
    except(DefaultCredentialsError) as e:
        print("Please insure your credential is available", e)
    for json_file in glob.glob("%s*.json" % JSON_FOLDER_PATH):
        with open(json_file) as f:
            data = json.load(f)
        available_langs = data["available_langs"]
        if lang_code in available_langs:
            continue
        content = data["content"]
        print("currently file is translating: %s" % json_file)
        for key in tqdm(content):
            text = content[key]["1"]
            if isinstance(text, list):
                text_list = []
                for sentence in text:
                    translated_text = translate(sentence, translate_client, LANGS_CODE[lang_code]["lang_code"])
                    text_list.append(translated_text)
                content[key][lang_code] = text_list
            else:
                translated_text = translate(text, translate_client, LANGS_CODE[lang_code]["lang_code"])
                content[key][lang_code] = translated_text

        available_langs.append(lang_code)
        final_content_dict = {"available_langs": available_langs, "content": content}
        with open(json_file, "w", encoding="utf-8") as json_f:
            json.dump(final_content_dict, json_f)


if __name__ == "__main__":
    translateJsonFiles("2")