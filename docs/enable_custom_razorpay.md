# Register Custom Razorpay

## **Feature:**
**Register Custom Razorpay**

---

## Custom Razorpay Request

### **1. Default Configuration**
- By default, all clients use the **EduGorilla Razorpay account** for handling payment transactions.  
- This setup supports the **revenue-sharing model** between EduGorilla and the client.  

---

### **2. Premium Client Setup**
- When a **premium client** requests to integrate their **custom Razorpay account**, it is configured specifically for that client.  
- In this setup, **all revenue is credited directly** to the client’s Razorpay account.  

---

### **3. Webhook Configuration**
- Navigate to **Account and Settings → Webhooks → Add New Webhook** in the client’s Razorpay dashboard.  
- **Provide the webhook URL**: **https://testseries.edugorilla.com/payment/webhook/5c5294562b90a/razor**
- **Set a custom webhook secret** — this will be used for secure verification of webhook events.  
- This **webhook secret must be manually stored in the database** during the process of enabling the custom Razorpay integration.


### Steps to Retrieve Razorpay Client ID and Client Secret

1. Navigate to the Razorpay Partner Dashboard **Settings** page using the following URL:  
   **https://dashboard.razorpay.com/app/partners/settings**

2. In the left sidebar, click on **Partner Credentials**.

3. Under the **Live Credentials** section, click on **View**.

4. Your **Client ID (Key ID)** and **Client Secret (Key Secret)** will be displayed.

> **Note:**  
> Handle the Client Secret securely. Do not share it publicly or store it in unsecured locations.


## **Solution Steps:**

### 1. Obtain Razorpay Credentials:
- Follow the above steps to get the following credentials:  
  - `razorpay_api_key`  
  - `razorpay_api_secret`  
  - `razorpay_webhook_secret`

### 2. Update the Configuration Script:
- Open the script file **`enable_custom_razorpay.py`**.

### 3. Configure Razorpay Details:
- Update the script with the credentials received from the support team.

### 4. Execute on Live Server:
- Run the updated script on the **live server** to register and activate the custom Razorpay integration.

