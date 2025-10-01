# Android/IOS SDK key generation

## Private key generation

1. Install the required library using the command:
    ```bash
   pip install pycryptodome

2. Run the script on any computer to generate the private key
   ```bash
   from Crypto.Random import get_random_bytes

   with open(<file_path>, 'wb') as f:
      key = get_random_bytes(16)
      f.write(key)

3. transfer it to the server at the below location:
   ```bash
   /static/media/wl_client/<client_id> + 251994/cbc_private_key/private_key

4. The generated private key must also be securely shared with the Android team manager.

5. For each client, a unique private key must be generated. The script will create a new key every time it is executed. no key should ever be reused across multiple clients.

6. Ensure that any local copies of the generated private key are permanently deleted immediately after transferring it to the server.
