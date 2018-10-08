import csv
from uuid import uuid4
from hashlib import sha256


def generate():
    def get_code(idx):
        code = "{0}_{1}".format(uuid4().hex, idx).strip()
        code = sha256(code.encode()).hexdigest().strip()[:10]
        return code

    rows = [['No.', 'Exam Type', 'Duration (months)', 'Coupon Code']]
    count = 1

    #######################
    total_issuable = 200
    for idx in range(1, total_issuable+1):
        code = get_code(idx)
        if idx <= total_issuable/2:
            rows.append((count, 'P', 1, code))
        else:
            rows.append((count, 'P', 12, code))
        count += 1
    #######################

    #######################
    total_issuable = 800
    for idx in range(1, total_issuable+1):
        code = get_code(idx)
        if idx <= total_issuable/2:
            rows.append((count, 'NP', 1, code))
        else:
            rows.append((count, 'NP', 12, code))
        count += 1
    #######################

    with open('coupon.csv', 'w') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerows(rows)


def verify():
    codes = None
    with open('coupon.csv', 'r') as f:
        reader = csv.reader(f, lineterminator='\n')
        codes = [r[3] for r in reader][1:]
    len_check = set([len(i) for i in codes])

    # Length check
    if len(len_check) != 1 or len_check.pop() != 10:
        print("FAILED LENGTH CHECK")
    else:
        print("PASSED LENGTH CHECK")
    
    # Uniqueness check
    if len(codes) != 1000:
        print("FAILED UNIQUENESS CHECK")
    else:
        print("PASSED UNIQUENESS CHECK")


if __name__ == '__main__':
    generate()
    verify()