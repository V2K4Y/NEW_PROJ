## Overview

This document explains the app customization done specifically for **Apple App Review**.  
Our app normally requires users to **log in before accessing content** and does **not allow guest purchases**.  
However, for **Apple's review process**, we've introduced a temporary mechanism that:

- Allows Apple reviewers to **explore content without login**
- Enables **guest purchases** (without actual user login)

---

## App Review Detection Logic

### How We Detect "App Is Under Review"

1. **Fetch User IP**
   - API used: `https://api.ipify.org?format=json`
   - Returns the user's public IP address.

2. **Backend Validation**
   - The fetched IP is sent to our **internal API**.
   - Backend performs two checks:
     - Whether **IP location is outside India**.
     - Whether the **current app version exists in DB**.
   - If the **IP is outside India** and the **version is not found in DB**, we assume:
     ```
     App is under review
     ```

3. **Local Storage Flag**
   - Function: `doASCheckOfIPAndUpdateInLocalStorage`
   - It makes the required API calls and sets the key:
     ```
     is_app_opened_by_apple_user = true/false
     ```
   - This value is later used to decide app behavior.

---

## Functions Involved

### `doASCheckOfIPAndUpdateInLocalStorage`
- Fetches IP from the external API.
- Calls backend to confirm review status.
- Sets `is_app_opened_by_apple_user` in local storage.

### `isAppOpenedByAppleUserHardCheck`
- Called inside `SliderLayout` → `useSliderLogic` hook.
- Checks if the key `is_app_opened_by_apple_user` exists.
- If not found, calls `doASCheckOfIPAndUpdateInLocalStorage`.
- If present, executes callback directly.
- Runs **only on iOS**.

### `isAppOpenedByAppleUserLooseCheck`
- Assumes the key is already set.
- Returns the value of `is_app_opened_by_apple_user` (only on iOS).
- Returns `false` for non-iOS platforms.

---

## Guest Purchase Flow (Apple Review Mode)

When the app is under review, the purchase flow changes to allow **guest checkout**.

### Step-by-Step Flow

1. **Apple user proceeds to purchase**
   - `cart_page.js` mounts.
   - It opens `package_details.html` inside an iframe.

2. **Iframe URL Update**
   - Extra query parameters are appended if the app is under review:
     ```javascript
     if (isAppOpenedByAppleUserLooseCheck()) {
         this.iframe_url_cart_page += `&open_login_modal=${open_login_modal}&proceed_purchase_without_login=${proceed_purchase_without_login}`;
     }
     ```

3. **JS File Logic (`package_details.js`)**
   - When this file loads, it checks:
     ```javascript
     if ($scope.is_app_opened_by_apple_user &&
         getUrlArgument('open_login_modal') === 'false' &&
         getUrlArgument('proceed_purchase_without_login') === 'false') {
         let msg_parent = { 'if_action': 'ask_user_for_login_or_proceed_as_guest' };
         parent.postMessage(msg_parent, "*");
         return;
     }
     ```
   - Sends a message to React asking whether to **login or proceed as guest**.

4. **React Receives Message**
   - `cart_page.js` listens for this message.
   - Displays a modal asking:
     1. Login and continue purchase
     2. Continue purchase as a guest

5. **User Decision**
    - `handleClickForPurchase` - function is called
    - It expects parameter `is_opted_for_login`. Default value is set to true.
    - If user **chooses login**,  we will first logout the apple user, if already logged in as a guest earlier and opted for genuine login before purchase
    - If user **chooses guest**, following actions occur:
    - `handleClickForPurchase(false)` is triggered.

6. **Guest Login Mechanism**
   - Event message `get_device_verification_id_and_bundle_id` is sent to Swift.
   - Callback: `getDeviceIdAndBundleId`
     - Creates an email using device verification ID + bundle ID.
     - Logs in user internally (without explicit login screen).
     - Sets key:
       ```
       is_guest_login_for_apple = true
       ```

7. **Post Login**
   - User remains **unaware** of the guest login.
   - The app continues to checkout normally.
   - In sidemenu, we still show `Log In / Sign Up` even though user is login as for apple team, they are not logged in.
   - When they try to login, then we will first logout the user and then show them login screen. Check `SidebarMenu.js` component.
   - If they made any purchase, then after login we give them option in menubar to link their purchase with that account - `Link Purchase`.

---

## Helper Functions for Guest Flow

### `isAppleUserLoggedInAsGuest`
- Checks if the key `is_guest_login_for_apple` exists in local storage.
- Returns `true` if guest login is active.