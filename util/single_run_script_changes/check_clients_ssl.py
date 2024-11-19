"""
**Important:** This script is designed to be executed locally and not on the server.

This utility generates a CSV file containing SSL status information for all clients. 
The output file includes the following columns:
    1. Client ID
    2. Domain
    3. Status (a detailed message about SSL and domain configuration)

The utility requires an input CSV file generated through 
"util/single_run_script_changes/get_all_clients_csv.py". The input CSV file should 
have at least two columns:
    - 'id': Client ID
    - 'domain': The client's domain name.

For each client domain, the script:
    - Checks if the domain is accessible over HTTPS and HTTP.
    - Verifies the SSL configuration and identifies potential issues.
    - Validates DNS records to ensure proper domain setup.

The results are written to an output CSV file named 'clients_ssl_stats.csv', 
located in the script's directory.
"""

import csv
import os
import dns.resolver
import requests

def getDNSRecords(domain, record_name):
    try:
        all_records = dns.resolver.query(domain, record_name)
        return all_records
    except dns.resolver.NoAnswer:
        return False
    except dns.resolver.NXDOMAIN:
        return False
    except Exception as e:
        return False

def checkSslIssue(domain):
    try:
        response = requests.get("https://%s" % domain, timeout=10)
        if response.status_code == 526:
            return "SSL expired"
        return "No SSL issue"
    except requests.exceptions.SSLError:
        domain_record_for_aaaa = getDNSRecords(domain, "AAAA")
        if domain_record_for_aaaa:
            return "an AAAA record exists for the provided domain."

        domain_record_for_a = getDNSRecords(domain, "A")
        if domain_record_for_a:
            if len(domain_record_for_a) > 1:
                return "Incorrect configuration: multiple A record present for the provided domain."
            elif str(domain_record_for_a[0]) != '52.66.186.11':
                return "Incorrect configuration: invalid A record for the provided domain. The correct A record value should be '52.66.186.11'."
        else:
            return "Incorrect configuration: an A record does not exist for the provided domain."

        if domain[0:4] != 'www.':
            domain_with_www = 'www.%s' % domain
            domain_record_for_aaaa = getDNSRecords(domain_with_www, "AAAA")
            if domain_record_for_aaaa:
                return "Incorrect configuration: an AAAA record exists for the provided domain for www."

            domain_record_for_cname = getDNSRecords(domain_with_www, "CNAME")
            if domain_record_for_cname:
                if len(domain_record_for_cname) > 1:
                    return "Incorrect configuration: multiple CNAME record present for the provided domain for www."
                elif str(domain_record_for_cname[0]) != '%s.' % domain:
                    return "We cannot proceed due to an invalid CNAME record for the provided domain for www."
            else:
                return "Incorrect configuration: CNAME record does not exist for the provided domain for www."
        return "SSL error with correct configuration"
    except requests.exceptions.RequestException as e:
        return "Request error: %s" % repr(e)


def checkClient(client):
    domain = client["domain"]

    # Use CSS URL to check if the portal is out client or not
    https_url = "https://%s/static/css/wl_admin/homepage.css" % domain
    http_url = "http://%s/static/css/wl_admin/homepage.css" % domain

    stats = []
    try:
        requests.get(https_url, timeout=10).raise_for_status()
        stats += ["Our Client", "No issue"]
    except Exception:
        try:
            requests.get(http_url, timeout=10).raise_for_status()
            stats.append("Our Client")
            # SSL Issue check
            stats.append(checkSslIssue(domain))
        except Exception as e:
            stats.append("Request error: %s" % repr(e))

    return client["id"], domain, " - ".join(stats)


def main():
    # Read all clients from the CSV
    with open("clients.csv", "r", encoding="utf-8") as input_csv_file, open(
        "clients_ssl_stats.csv", "w", newline="", encoding="utf-8"
    ) as output_csv_file:
        csv_dict_reader = csv.DictReader(input_csv_file)
        writer = csv.writer(output_csv_file)
        writer.writerow(("Client ID", "Domain", "Status"))
        for row in csv_dict_reader:
            print("Checking client:", row["id"], "|", row["domain"])
            writer.writerow(checkClient(row))

    print(
        ">>> Data inserted successfully at %s"
        % os.path.abspath("clients_ssl_stats.csv")
    )


if __name__ == "__main__":
    main()
