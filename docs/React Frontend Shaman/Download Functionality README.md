# Common Download Functionality (`downloadData`)

This section explains the common download function implemented in `Constant.js`, which is used by **eLibrary**, **video**, and **live class** modules to handle file downloads.

---

## Overview

- `downloadData` handles downloads differently for **mWeb** and **native app (iOS/Android)**.  
- It provides callbacks for:  
  1. **Download success** → `downloadSuccess`  
  2. **Download progress** → `downloadProgress`  
  3. **Download error** → `downloadError`  

- All **data manipulation and data structure (DS) preparation** is handled by React.  
- Native apps (Swift/Android) only perform the download and store the file in local storage as a key-value pair.

---

## Download Flow

1. **User Initiates Download**  
   - When a user clicks the **download icon**, `downloadData` is called.  

2. **Triggering Native Download**  
   - `downloadData` sends an event to Swift/Android to start the download:  
     ```text
     start_download_and_get_ns_user_default_key_data
     ```

3. **Native App Downloads the File**  
   - Swift/Android downloads the file and stores it in local storage under a specific key based on file type:  
     - **EBook** → `'elib_ds'`  
     - **Video** → `'video_ds'`  
     - **Live Class Recording** → `'live_class_recording_ds'`  

---

## Callbacks

### 1. `downloadSuccess`

- **Called by Swift/Android** when the download completes successfully.  
- **Parameters**:  
  - `ns_user_default` → Previously stored downloaded data  
  - `core_data` → Downloaded data (same data that React sent to Swift)  
  - `document_file_path` → Path where the file is stored  

- **Functionality**:  
  - Prepares the downloaded data DS in React  
  - Appends it to `ns_user_default`  
  - Sends it back to Swift/Android for storage in their local key-value storage  

---

### 2. `downloadError`

- **Called by Swift/Android** if the download fails.  
- **Parameter**: Error code describing the failure.  
- **Functionality**: Updates React state to handle the error and show messages to the user.

---

### 3. `downloadProgress`

- **Called by Swift/Android** while the download is in progress.  
- **Parameter**: Progress percentage.  
- **Functionality**: Updates React state to show download progress to the user.

---

## Retrieving Downloaded Data

- `getDownloadedData` is a function defined in React to fetch the latest downloaded data from Swift.  
- This ensures that the React app always has the **current downloaded files and progress**.

---

## Key Points

1. There is a **single common function (`downloadData`)** used by **eLibrary**, **video**, and **live class** modules.  
2. **React handles all data manipulation** and prepares the data structure before sending it to native apps.  
3. Swift/Android **only downloads the file** and stores it in local storage in a **key-value format**.  

---

**File Type Keys for Storage**:

| Module                 | Storage Key                  |
|------------------------|------------------------------|
| EBook (eLibrary)        | `elib_ds`                    |
| Video                  | `video_ds`                   |
| Live Class Recording   | `live_class_recording_ds`    |
