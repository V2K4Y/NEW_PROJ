# egAPICall — Unified API Request Handler

The `egAPICall` function provides a **centralized, consistent way** to perform AJAX API calls.
It includes built-in handling for:

* Login/session expiration and auto-relogin recovery
* Global loader (shimmer) control
* Error callbacks
* Optional Promise support
* Seamless retry of failed requests after user logs back in

---

## Function Definition

```js
export function egAPICall(
  rel_url,                 // (String) Relative API endpoint, appended to BASE_URL
  callback,                // (Function) Called on success with (eg_this, resp)
  eg_this = null,          // (Any) Optional context (usually `this`)
  opt_req_parameters = {}, // (Object) Additional AJAX options (type, data, headers, etc.)
  error_callback = null,   // (Function) Called on request failure
  show_loader_api_call = true,  // (Boolean) Show/hide loader during request
  login_error_handling = true,  // (Boolean) Handle auto-logout automatically
  shimmer_key = 0               // (Number) Used to identify specific loader instances
)
```

---

## Core Responsibilities

### 1. Perform API Requests

* Automatically prefixes `rel_url` with a global `BASE_URL`.
* Uses jQuery’s `$.ajax` internally.
* Passes `xhrFields: { withCredentials: true }` to include cookies/sessions.
* Returns either:

  * Nothing (when a `callback` is provided), or
  * A `Promise` (when `callback` is `null`).

---

### 2. Loader Management

The function integrates with a **global shimmer/loader system** to show/hide loading indicators.

* Before sending the request, if `show_loader_api_call` is `true` and the global loader is active, it calls:

  ```js
  updateLoaderCounterState(true, shimmer_key);
  ```
* After request success or failure, it calls:

  ```js
  updateLoaderCounterState(false);
  ```

This ensures that all concurrent API calls contribute correctly to the shared loading state.

---

### 3. Login Expiration & Auto-Relogin Handling

When an API returns a response where `resp.status` is `false`,
`egAPICall` assumes one of two scenarios:

1. **User is not logged in (session expired)**
2. **Request failed for other reasons (still logged in)**

To differentiate, it performs another request:

```js
/api/v2/userprofile?action=myaccount
```

If this endpoint returns **HTML content** instead of JSON, it means the user is logged out.

#### Auto-Relogin Recovery Flow

If the user is found **logged out**:

1. It sends a broadcast message through `getInternalBroadcastChannel()`:

   ```js
   { if_action: 'l2_page_handle_user_logged_out', if_data: -1 }
   ```

   → This tells the `L2Page.js` to begin the **login process**.
      ```js
      const bd_case_channel = getInternalBroadcastChannel();
      bd_case_channel.onmessage = e => {
          if (e.data.if_action === 'l2_page_handle_user_logged_out') {
              this.toggleLoginModal(e.data.if_data);
          }
      }
      ```
2. It attaches a message listener:

   ```js
   bd_comm_channel.addEventListener("message", handlePostLogin);
   ```

   This waits for the event when user logged in back

   ```js
   if_action: 'l2_page_handle_user_logged_in_after_autologout'
   ```

3. When this message arrives (meaning the user has logged back in),
   it **automatically re-calls** the original failed API:

   ```js
   egAPICall(rel_url, callback, eg_this, opt_req_parameters, error_callback, show_loader_api_call, false, shimmer_key);
   ```

This restores the original API flow **without requiring user action** or manual retries in the UI.

If the user **was still logged in**, the original callback (`user_already_logged_in_callback`) is executed normally.

---

### 4. Success & Error Handling

#### On Success

* If `resp.status` is `true`:
  → Calls the provided `callback(eg_this, resp)`.

* If `resp.status` is `false` and `login_error_handling` is `true`:
  → Triggers the **auto-relogin handling** logic (see above).

#### On Error

* Hides loader (if active).
* Executes `error_callback()` if provided.

---

### 5. Promise-Based Usage

If no `callback` is passed, `egAPICall` returns a **Promise**:

```js
egAPICall("/api/v2/courses", null, null, { type: "GET" })
  .then(resp => {
    console.log("Response:", resp);
  });
```

Under the hood, this still uses the same retry and relogin logic to ensure consistent behavior.

---

## Internal Communication Flow (Simplified Diagram)

```
egAPICall()
 ├──> $.ajax() → server
 │     ├──> success: resp.status = true → callback()
 │     ├──> success: resp.status = false → apiCallUserNotLoggedInHandling()
 │     │         ├──> /api/v2/userprofile?action=myaccount
 │     │         ├──> logged_in = false → postMessage("user_logged_out")
 │     │         ├──> wait for postMessage("user_logged_in_after_autologout")
 │     │         └──> retry original API call
 │     └──> error → error_callback()
 └──> Loader start/end control
```

---

## Key Components Used

| Component                       | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| `BASE_URL`                      | Global API base URL                                           |
| `GLOBAL_LOADER_READY.active`    | Global loader state flag                                      |
| `updateLoaderCounterState()`    | Updates shimmer/loader counters                               |
| `getInternalBroadcastChannel()` | Provides a channel for inter-component messaging              |
| `L2Page.js`                     | Handles showing login UI and broadcasting post-login messages |

---

## Notes & Best Practices

* Always provide an `error_callback` for critical operations.
* If your component does **not** require login recheck, set `login_error_handling = false`.
* Avoid passing `callback = null` unless you specifically want to use Promises.
* Use a unique `shimmer_key` when calling multiple APIs simultaneously, to prevent loader miscount.