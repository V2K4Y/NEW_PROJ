import dotenv, os, glob
from tornado import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

def main():
    print(">>> Removing url from json files")
    main_dir_abspath = "../../%s" % os.getenv("L2_SINGLE_PAGE_DESCRIPTION_PATH")
    for file_abspath in glob.glob('%s/**/*.json' % main_dir_abspath):
        with open(file_abspath, 'r', encoding="UTF-8") as json_file:
            data = escape.json_decode(json_file.read())
        if 'logo_redirect_url' in data:
            del data['logo_redirect_url']
            with open(file_abspath, "w", encoding="UTF-8") as updated_json:
                updated_json.write(escape.json_encode(data))


if __name__ == '__main__':
    main()