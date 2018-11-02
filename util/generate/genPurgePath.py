import glob

def getNames(path):
    for i in glob.glob(path):
        x = i.replace('../', '')
        x = 'https://testseries.edugorilla.com/' + x
        print(x)

def main():
    a = ['../static/css/*', '../static/css/mobile/*', '../static/js/*', '../static/js/mobile/*', '../static/js/admin/*', '../static/css/admin/*']
    for i in a:
        getNames(i)

if __name__ == '__main__':
    main()
