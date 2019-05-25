import re
from datetime import datetime
from dateutil import tz

def interpretTime(str_stamp):
    stamp = datetime.strptime(str_stamp, "%d/%b/%Y %I:%M:%S %p")
    stamp = stamp.replace(tzinfo=tz.gettz('Asia/Kolkata'))
    return stamp

def getReqTime(line):
    req_time = re.search(r'\[[\s\w/:+]+\]', line)
    stamp_UTC = datetime.strptime(req_time.group(0), "[%d/%b/%Y:%H:%M:%S +0000]").replace(tzinfo=tz.gettz('UTC'))
    stamp_local = stamp_UTC.astimezone(tz.gettz('Asia/Kolkata'))
    return stamp_local

def readLines(fname, trange):
    with open(fname, 'r') as f:
        lines = f.readlines()
    filtererd_lines = []
    for line in lines:
        req_time = getReqTime(line)
        # Ignore static file requests
        if '/static/' in line: continue
        # Ignore lines that don't beling to our domain
        if 'testseries.edugorilla.com' not in line: continue
        # Filter by time-range
        if trange[0] <= req_time <= trange[1]:
            ist_time = req_time.strftime("%d/%b/%Y %I:%M:%S %p")
            formatted_line = 'IST Time:%s\n%s\n%s' % (ist_time, '-'*(len(ist_time)+9), line)
            filtererd_lines.append(formatted_line)
    return filtererd_lines

def main(trange):
    fname = "/var/log/nginx/access.log"
    #fname = "../access.log"
    filtererd_lines = readLines(fname, trange)

    with open('filtererd_lines.txt', 'w') as f:
        f.write('\n\n'.join(filtererd_lines))

if __name__ == '__main__':
    t0 = "25/May/2019 01:30:00 PM"
    t1 = "25/May/2019 01:35:00 PM"
    trange = (interpretTime(t0), interpretTime(t1))
    main(trange)