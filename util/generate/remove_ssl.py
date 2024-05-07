import asyncio
import subprocess


async def main():
    domain_list = []

    domain_list = list(set(domain_list))
    with open('/home/ubuntu/public_html/wl_shaman/util/generate/remove-certificates.sh', 'r') as f:
        renew_erp_ssl = f.read()

    for domain in domain_list:
        print('Domain:', domain)
        temp_renew_erp_ssl = renew_erp_ssl.replace('domain_name', domain)
        with open('/home/ubuntu/public_html/wl_shaman/util/generate/temp-remove-certificates.sh', 'w') as f:
            f.write(temp_renew_erp_ssl)
        subprocess.call(['sh', '/home/ubuntu/public_html/wl_shaman/util/generate/temp-remove-certificates.sh'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())