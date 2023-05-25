import os
import asyncio
from os import getenv
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

async def main():
    files = os.path.join(os.path.dirname(__file__), '../../%s/' % getenv("WHITELABEL_CLIENT_MEDIA_PATH"))
    for file in os.scandir(files):
        try :
            file_path = files + file.name + '/exam_menu/main_menu.css'
            base = os.path.splitext(file_path)[0]
            os.rename(file_path, base + '.json')
        except BaseException as e:
            print(e)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())