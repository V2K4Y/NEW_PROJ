# iOS In-App Purchase Flow

## Overview

This document explains how the **Apple In-App Purchase** (IAP) flow is triggered when a user clicks **"Buy Now"** inside the app.
The flow involves communication between **Angular**, **React**, and **Swift** layers using structured events.


## System Architecture

## Step-by-Step Purchase Flow

### **Step 1 — User Clicks "Buy Now"**

- When the user clicks the **Buy Now** button, the function
`send_inapp_applepay()` is triggered.
- Notifies the React layer that the Apple Pay purchase flow has started.

```javascript
function send_inapp_applepay() {
  let msg_parent = {
    'if_action': 'apple_pay_button_clicked_step_1',
  };
  parent.postMessage(msg_parent, "*");
}
```

### **Step 2 — React Receives Step 1 Event**

React listens for postMessage events from Angular.
When it receives the event with action `apple_pay_button_clicked_step_1`, it performs the following:

* Displays a **loader** and **informational text** on the screen.
* Prepares for the next stage of the payment flow.

### **Step 3 — Angular Sends Purchase Details**

- After the payment pre-processing (e.g., fetching IAP product details from the server), Angular sends another message to React:

```javascript
let msg_parent = {
  'if_action': 'apple_pay_button_clicked_step_2',
  'if_data': {
    'product_iap_reporting_id': response.data.result.data.product_iap_reporting_id,
    'txnid': response.data.result.data.txnid,
    'amount': response.data.result.data.amount,
  }
};
parent.postMessage(msg_parent, "*");
```

- Pass the product details and identifiers to React for initiating the native in-app purchase.

**Event Details:**

| Field                      | Description                             |
| -------------------------- | --------------------------------------- |
| `product_iap_reporting_id` | Unique product ID used for Apple IAP    |
| `txnid`                    | Transaction ID generated on the backend |
| `amount`                   | Transaction amount                      |


### **Step 4 — React Forwards Request to Swift**

Upon receiving `apple_pay_button_clicked_step_2`, React sends a native event to Swift to start the Apple in-app purchase process.

```js
wv_action = "purchase_gibbon_package";
wv_data = product_iap_reporting_id;
```

### **Step 5 — Swift Handles Purchase (StoreKit 2)**

Swift receives the event and initiates the purchase process via StoreKit:

```swift
else if (wv_message.wv_action == "purchase_gibbon_package") {
    let iap_product_id = wv_message.wv_data!
    Task {
        let products = try await Product.products(for: [iap_product_id])
        guard products.first != nil else {
            let js_string = "inAppPurchaseCallback(-10)";
            await self.webView?.evaluateJavaScript(js_string)
            return
        }
        let (purchase_status, transaction_details) = try await self.parent.purchase_manager.purchase(products.first!)
        let js_string = "inAppPurchaseCallback(\(purchase_status), \(transaction_details))";
        await self.webView?.evaluateJavaScript(js_string)
    }
}
```

**Flow Summary:**

1. Swift uses StoreKit to fetch the product by its ID.
2. If found, the purchase process begins.
3. Swift sends the transaction result back to React via `inAppPurchaseCallback(...)`.

## Full Communication Flow Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant A as Angular
    participant R as React
    participant S as Swift (StoreKit)

    U->>A: Clicks "Buy Now"
    A->>R: postMessage({if_action: "apple_pay_button_clicked_step_1"})
    R->>R: Show loader and message
    A->>R: postMessage({if_action: "apple_pay_button_clicked_step_2", if_data: {...}})
    R->>S: Send native event ("purchase_gibbon_package", product_iap_reporting_id)
    S->>S: Initiate StoreKit purchase
    S-->>R: inAppPurchaseCallback(purchase_status, transaction_details)
    R-->>A: Update UI or trigger backend verification
```
### **Swift Code Documentation Link**
[Click here to view the Swift Code Documentation](https://gitlab.com/shashwat16/gibbon-ios-app/-/blob/main/docs/In%20App%20Purchase%20README.md?ref_type=heads)