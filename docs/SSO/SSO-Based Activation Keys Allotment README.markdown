# SSO-Based Activation Keys Allotment
### (for `genCouponCode.py`)

---

## Overview

The script (`genCouponCode.py`) generates activation coupon codes and inserts them into the corresponding database tables based on configurations provided. It supports multiple coupon types and batches, adjusting parameters like discount percent, validity, and coupon metadata.

---

## Mandatory Code Changes for SSO Based Activation Keys

Before running the script, **you must update the following parts** within the `main_type_3()` function:

### 1. **Line 196**
- **Current:** `'1015': 1`
- **Update:**  
  Change it to `'1008': <Number of activation keys>`  
  > _(i.e., replace `1015` with `1008` inside the `GEN_CONFIG` dictionary.) and value will be the number of activation keys to be alloted_

---

### 2. **Line 198**
- **Current:** `WL_CLIENT_ID = 1`
- **Update:**  
  Replace `WL_CLIENT_ID` with the correct client ID for which the activation keys are to be alloted.

---

### 3. **Line 216**
- **Current:**  
  `date_created = "10/May/2019 12:00:00 AM"`
- **Update:**  
  Modify the `date_created` value to the new date you want your coupon batch to be associated with.  
  Format must be:
  ```
  DD/Mon/YYYY 12:00:00 AM
  ```
  Example: `"28/Apr/2025 12:00:00 AM"`

---

### 4. **Line 224**
- **Current:**  
  `name_prefix = 'May'`
- **Update:**  
  Change `name_prefix` to the correct batch name or identifier for easy tracking.  
  Example:  
  ```
  name_prefix = 'April'
  ```

---

## How to Run

After making the required changes:

1. Run the script:
   ```bash
   python genCouponCode.py
   ```

2. The script will automatically generate the codes and (if `db_commit=True`) insert them into the configured Postgres database.

---

## Notes

- The database credentials are loaded from the `.env` file located **two directories above** the script.
- Coupon codes are 10 characters long and hashed from UUID and group index.
- If `db_commit=False` in the script, no data will actually be inserted; useful for dry runs.
- Always verify coupon uniqueness and code length — the script has built-in verification.

---

## Summary of Important Variables

| Variable | Purpose |
|:---------|:--------|
| `GEN_CONFIG` | Specifies the group code and the number of coupons to generate. |
| `WL_CLIENT_ID` | Whitelabel client identifier. |
| `date_created` | Timestamp of when the coupon batch is created. |
| `name_prefix` | Friendly name associated with the batch. |

---

