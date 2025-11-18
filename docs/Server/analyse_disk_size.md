# Automatic Email Notification When Server Disk is Full

## **Feature:**
**Automatic Email Notification When Server Disk is Full**

---

## **Explanation:**

- This feature helps prevent downtime and accessibility issues caused by full storage on the **server** or **Dropbox**.  
- When the **server disk** becomes full, the website stops responding.  
- When **Dropbox storage** reaches its limit, clients are unable to upload or access their content.  
- To address this, an **automated email alert** is triggered when the defined storage threshold is breached.  

---

## **Threshold Details:**
- **Server Disk Threshold:** 5 GB remaining  
- **Dropbox Threshold:** 100 GB remaining  
- Threshold values can be modified as needed.

---

## **Configuration Instructions:**
- To update the threshold values:  
  - Open the script **`autoSendMailWhenDiskSizeThresholdBreaches.py`**.  
  - Update the respective threshold limits within the script.  
- The script is configured to run **every hour** via a cron job, automatically checking disk usage and sending alert emails when necessary.
