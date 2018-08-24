import re
import os

fname = 'ecatalog.html'

######################################

fname = '../template/' + fname
with open(fname, 'r') as f:
    data = f.read()

# absolute to relative
def abs_to_relative():
    trans = re.findall(r"(src|href)=\"((css|images|js).*?)\"", data)
    while True:
        x = re.search(r"(src|href)=\"((css|images|js).*?)\"", data)
        if x:
            word = x.group(2)
            data = data.replace(word, "{{ static_url('%s') }}"%word)
            print(word)
        else:
            break

    with open(fname, 'w') as f:
        f.write(data)

# relative to absolute
def rel_to_absolute(data):
    trans = re.findall(r"({{ static_url\('(.*?)'\) }})", data)
    for i in trans:
        new_wrod = os.path.join(os.path.dirname(os.getcwd()),"static" , i[1])
        print(new_wrod)
        data = data.replace(i[0], new_wrod)

    with open(fname, 'w') as f:
        f.write(data)

if __name__ == '__main__':
    rel_to_absolute(data)