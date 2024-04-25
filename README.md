# Update Static Content of website
* **Step 1** : Initially, we should import all CSV files into the folder named `static/json/raw_static_content_json/csv_files/.`
* **Step 2** : And then [Run script](https://gitlab.com/shashwat-vik/shaman-mirror/-/blob/whitelabel/util/generate/generateJsonAndCsv.py) given below
    ```
    python .\util\generate\generateJsonAndCsv.py
    ```
With this Script, first, generate JSON files based on a CSV file and then re-arrange the content according to the language with the help of generating these JSON files.