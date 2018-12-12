import glob

def getNames(path):
    for i in glob.glob(path, recursive=True):
        x = i.replace('../', '')
        x = 'https://testseries.edugorilla.com/' + x
        print(x)

def main():
    a = ['../../static/css/**/*.css', '../../static/js/**/*.js']
    for i in a:
        getNames(i)

if __name__ == '__main__':
    main()
