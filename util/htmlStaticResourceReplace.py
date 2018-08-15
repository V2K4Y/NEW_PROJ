import re

fname = 'template/homepage.html'
with open(fname, 'r') as f:
    data = f.read()

trans = re.findall(r"(src|href)=\"((css|images|js).*?)\"", data)
while True:
    x = re.search(r"(src|href)=\"((css|images|js).*?)\"", data)
    if x:
        word = x.group(2)
        data = data.replace(word, "{{ static_url('%s') }}"%word)
        print(word)
    else:
        break

with open('template/a.html', 'w') as f:
    f.write(data)
