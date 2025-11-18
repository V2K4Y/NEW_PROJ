# Traffic Analyzer

## **Process:**
**Traffic Analyzer**

---

## **Explanation:**

- To protect the server from **malicious attacks**, continuous monitoring is performed to detect any **unwanted or suspicious IPs** attempting to access server resources.  
- The script **`block_ips_in_nginx_using_analyze_output.py`** runs continuously on the server to identify and block such IPs automatically.  
- When a suspicious IP is detected, it is added to the **blocked IP list**, preventing further access attempts.  

---

## **Verification and Configuration Steps:**

### 1. Access the Monitoring Session:
- Open the **tmux session `X`**.  

### 2. Navigate to Attack Analysis Window:
- Switch to the **2nd window — “Attack Analysis”**.  

### 3. Open the Monitoring Script:
- Open the script **`block_ips_in_nginx_using_analyze_output.py`** for review or updates.  

### 4. Manage IP Lists:
- To **exclude** a safe IP, add it to the **excluded IPs list**.  
- To **block** a specific IP or network, add it to the **`banned_isp_names`** list.  

### 5. Check the Blocked IPs Configuration File:
- All blocked IPs are recorded in the configuration file:  /etc/nginx/blockips.conf

## Steps to whitelist IPs

1. **Verify Block Status**  
   - Check if the client’s IP address is listed in the **blocked IP list**.  

2. **Remove from Block List**  
   - If the IP is found, remove it from the blocked list to restore client access.  

3. **Prevent Future Blocking**  
   - Open the script **block_ips_in_nginx_using_analyze_output.py**.  
   - Add the same IP address to the **excluded IPs list** within the script.  
   - This ensures the IP will be **excluded from automatic blocking** in future analysis cycles.  
