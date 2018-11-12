'''
This utility converts the relative links in html file sto absolute.
Otherwise they create an issue while genrating pfd report, as iframe are opened inside html canvass.
'''


from bs4 import BeautifulSoup
from os.path import dirname, basename
import glob, os
import shutil


def getAllFiles():
    return glob.glob("../../static/media/qdump/*/*.htm") + glob.glob("../../static/media/qdump/*/*.html")


def fix_per_file(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        html = f.read()
    soup = BeautifulSoup(html, 'lxml')
    sub_urls = [i['src'] for i in soup.find_all('img')]	
    updated_links = 0
    for s_url in sub_urls:
        # This condition implies that its a relative link
        if s_url[:4] not in ['http', 'www:']:
            # /images/picture.jpg
            if s_url[0] == '/':
                abs_url = "https://testseries.edugorilla.com%s" % s_url
            # images/picture.jpg
            else:
                parent = basename(dirname(file_path))
                print(parent)
                abs_url = "https://testseries.edugorilla.com/static/media/qdump/%s/%s" % (parent, s_url)
            html = html.replace(s_url, abs_url)
            updated_links += 1
    if updated_links:
        print('fname:', file_path)
        print("Updated links:", updated_links)
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(html)


def backup_passages():
    passage_backup_path = "passage_backup"
    if not os.path.exists(passage_backup_path):
        os.mkdir(passage_backup_path)

    for file_path in getAllFiles():
        parent_name = basename(dirname(file_path))
        new_path = "%s/%s" % (passage_backup_path, parent_name)
        if not os.path.exists(new_path):
            os.mkdir(new_path)
        shutil.copy(file_path, new_path)


def main():
    for file_path in getAllFiles():
        fix_per_file(file_path)


if __name__ == '__main__':
    if 1:
        backup_passages()
    else:
        main()
