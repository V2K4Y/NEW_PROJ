"""Split a client-contact CSV into valid and review files. Python 3.5.

This script never changes the source CSV and never sends email.
Rows with multiple or malformed addresses go to the review file.
"""

import argparse
import csv
import os
import sys
from email.utils import parseaddr


def valid_address(value):
    value = (value or '').strip()
    name, address = parseaddr(value)
    if (not address or address != value or name or address.count('@') != 1 or
            any(char.isspace() for char in address)):
        return None
    return address


def new_private_file(path):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    return os.fdopen(fd, 'w', encoding='utf-8', newline='')


def prepare(source_path, valid_path, review_path):
    if os.path.abspath(valid_path) == os.path.abspath(review_path):
        raise ValueError('Valid and review paths must be different')
    if (os.path.abspath(source_path) in
            (os.path.abspath(valid_path), os.path.abspath(review_path))):
        raise ValueError('Output path must differ from source CSV')
    if os.path.exists(valid_path) or os.path.exists(review_path):
        raise FileExistsError('An output file already exists; choose new paths')

    valid_count = 0
    review_count = 0
    with open(source_path, newline='', encoding='utf-8-sig') as source:
        reader = csv.DictReader(source)
        if not reader.fieldnames or 'email' not in reader.fieldnames:
            raise ValueError('Source CSV requires an email column')
        fields = reader.fieldnames
        valid_file = new_private_file(valid_path)
        try:
            review_file = new_private_file(review_path)
        except Exception:
            valid_file.close()
            os.unlink(valid_path)
            raise
        try:
            with valid_file, review_file:
                valid_writer = csv.DictWriter(valid_file, fieldnames=fields)
                review_writer = csv.DictWriter(
                    review_file, fieldnames=fields + ['csv_line', 'reason'])
                valid_writer.writeheader()
                review_writer.writeheader()
                for row in reader:
                    address = valid_address(row.get('email'))
                    if address:
                        row['email'] = address
                        valid_writer.writerow(row)
                        valid_count += 1
                    else:
                        row['csv_line'] = reader.line_num
                        row['reason'] = 'Invalid or multiple email addresses'
                        review_writer.writerow(row)
                        review_count += 1
        except Exception:
            os.unlink(valid_path)
            os.unlink(review_path)
            raise

    print('Valid rows:', valid_count)
    print('Rows needing review:', review_count)
    print('Valid CSV:', os.path.abspath(valid_path))
    print('Review CSV:', os.path.abspath(review_path))
    print('Original CSV unchanged:', os.path.abspath(source_path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', required=True, help='Original contacts CSV')
    parser.add_argument('--valid', help='New CSV for single valid addresses')
    parser.add_argument('--review', help='New CSV for invalid or multiple addresses')
    args = parser.parse_args()
    base, extension = os.path.splitext(args.csv)
    valid_path = args.valid or base + '-valid.csv'
    review_path = args.review or base + '-review.csv'
    try:
        prepare(args.csv, valid_path, review_path)
    except Exception as error:
        print('Preparation failed: {}: {}'.format(type(error).__name__, error),
              file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
