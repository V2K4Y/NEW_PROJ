# Firebase Registration for New Client

## **Feature:**
**Register Firebase for a New Client**

---

## **Solution Steps:**

### 1. Obtain Firebase Configuration File:
- Request the **Firebase JSON file** from the Android development team.  
- This file contains all necessary configuration details specific to the client’s Firebase project.

### 2. Access the Admin Panel:
- Log in to the admin panel.  
- Navigate to option **#38 — “Register Firebase Notification.”**

### 3. Open the Firebase Registration Page:
A new page will open at the following URL:  
```
https://testseries.edugorilla.com/admin/notification?action=register_firebase_notification_for_android
```

### 4. Upload and Register the Firebase File:
- Upload the obtained Firebase JSON file.  
- Click **Submit** to complete the registration process.


## Explanation

We have registered **Firebase service account JSON files** in the backend. These service accounts enable secure communication between our backend server and **Firebase Cloud Messaging (FCM)** for sending notifications to client applications.

A **single service account** can be associated with **multiple client apps** that belong to the same Firebase project. Each service account JSON file contains essential **authentication credentials**, including private keys, client email, and project configuration details.

### **Notification Flow**

1. The backend selects the corresponding **service account JSON** for the client.  
2. It authenticates with **FCM** using the credentials from the JSON file.  
3. **FCM** verifies the Firebase project and delivers the notification to the correct app instance using the device’s **FCM token**.  

This ensures a **secure and reliable notification delivery process** across all integrated client applications.
