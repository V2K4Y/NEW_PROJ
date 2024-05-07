import asyncio
import subprocess


async def main():
    domain_list = []

    domain_list = list(set(domain_list))

    shell_script_file_dir_path = '/home/ubuntu/public_html/wl_shaman/util/generate'

    with open('%s/configure_ssl.sh' % shell_script_file_dir_path, 'r') as f:
        renew_erp_ssl = f.read()

    for domain in domain_list:
        print('Domain:', domain)
        arg_for_www_domain = '-d www.domain_name' if domain[0:4] != 'www.' else ''
        temp_renew_erp_ssl = renew_erp_ssl.replace('arg_for_www_domain', arg_for_www_domain).replace('domain_name', domain)
        with open('%s/temp-configure_ssl.sh' % shell_script_file_dir_path, 'w') as f:
            f.write(temp_renew_erp_ssl)
        subprocess.call(['sh', '%s/temp-configure_ssl.sh' % shell_script_file_dir_path])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())