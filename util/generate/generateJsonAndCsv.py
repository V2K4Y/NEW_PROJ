import json, glob, os, csv


JSON_FOLDER_PATH = "../../static/json/raw_static_content_json/"           # Folder path of page text content json files
CSV_FOLDER_PATH = "../../static/json/raw_static_content_json/csv_files/"  # Folder path of csv files

with open("../../static/json/languages_map.json", encoding="utf-8") as f:
    LANGUAGES_MAP = json.load(f)


def convertJsonToCsv():
    """
    Convert json file into customized csv file format
    """

    for file_path in glob.glob("%s*.json" % JSON_FOLDER_PATH):
        with open(file_path, 'r', encoding="utf-8") as json_file: 
            data = json.load(json_file) 
        available_langs_name = list(map(lambda lang_code: LANGUAGES_MAP[lang_code]["fullname"], data["available_langs"]))
        content = data["content"]

        # now we will open a file for writing 
        if not os.path.exists(CSV_FOLDER_PATH):
            os.makedirs(CSV_FOLDER_PATH)
        csv_file = file_path.replace("\\", "/").replace(JSON_FOLDER_PATH, CSV_FOLDER_PATH).replace(".json", ".csv")
        csv_rows = []
        # Writing headers of CSV file 
        header_text = ["key"]
        header_text.extend(available_langs_name)
        csv_rows.append(header_text)
        for key in content:
            # Following condition is used to check wether 'mock_interview_content' present in 'campaign_page.csv' file , this check is due to constraint of time
            if key == 'mock_interview_content' and os.path.basename(csv_file) == 'campaign_page.csv': 
                continue
            # If text content is not in list form then simply add this
            if not isinstance(content[key]["1"], list):
                text_content = [key]
                for lang_key in data["available_langs"]:
                    text_content.append(content[key][lang_key])
                csv_rows.append(text_content)
                continue
            # Interate the list text by the length of the list
            for idx in range(len(content[key][data["available_langs"][0]])):
                lang_text = [""]
                if idx == 0:
                    lang_text = [key]
                for lang_key in data["available_langs"]:
                    lang_text.append(content[key][lang_key][idx])
                # Writing data of CSV file 
                csv_rows.append(lang_text)
        with open(csv_file, 'w', encoding="utf-8-sig") as data_file:
            # create the csv writer object 
            csv_writer = csv.writer(data_file, lineterminator='\n')
            csv_writer.writerows(csv_rows)
        print("CSV file has been generated at==============:", csv_file)


def convertCsvToRawJson():
    """
    Convert Csv format to json raw format to generate final json file
    """
    # Create a dict to map language full name with language code
    lang_code_with_name = dict(map(lambda lang_code: (LANGUAGES_MAP[lang_code]["fullname"], lang_code), LANGUAGES_MAP.keys()))
    text_key = ""
    for file_path in glob.glob("%s*.csv" % CSV_FOLDER_PATH):
        with open(file_path, "r", encoding="utf-8") as csv_file:
            csv_data = list(csv.reader(csv_file))
        # Map language names with language code frome csv file
        available_langs = list(map(lambda lang_name: lang_code_with_name[lang_name], csv_data[0][1:]))
        content = {}
        for row in csv_data[1:]:
            if not row:
                continue
            # If key element(row[0]) is found then update the text key value to make list off all texts and add that key to content
            if row[0]:
                text_key = row[0]
                content[text_key] = {}
            for idx, lang_data in enumerate(row[1:]):
                # Check the content by key if key not found then simply update otherwise make list of text to append
                if available_langs[idx] in content[text_key]:
                    if not isinstance(content[text_key][available_langs[idx]], list):
                        content[text_key][available_langs[idx]] = [content[text_key][available_langs[idx]]]
                    content[text_key][available_langs[idx]].append(lang_data)
                else:
                    content[text_key][available_langs[idx]] = lang_data
        json_file = file_path.replace(".csv", "_.json")
        json_file = file_path.replace("\\", "/").replace(CSV_FOLDER_PATH, JSON_FOLDER_PATH).replace(".csv", ".json")
        with open(json_file, "w", encoding="utf-8") as f:
            json.dump({"available_langs": available_langs, "content": content}, f)
        print("JSON file has been generated at ==============:", json_file)


def restructureJsonData():
    """
    Recreate json files for different languages
    """
    for file_name in glob.glob("%s*.json" % JSON_FOLDER_PATH):
        output_file = file_name.replace("raw_static_content_json", "final_static_text_json").replace(".json", "")
        output_folder = JSON_FOLDER_PATH.replace("raw_static_content_json", "final_static_text_json")
        if not os.path.exists(output_folder):
            os.makedirs(output_folder)
        with open(file_name, "r", encoding="utf-8") as f:
            dict_ds = json.load(f)
        content= dict_ds['content']
        for lang_code in dict_ds["available_langs"]:
            final_dict = {}
            for key in content:
                if lang_code in content[key]:
                    final_dict.update({key: content[key][lang_code]})
                else:
                    print("\ntext data is not available for language code (%s)" % lang_code)
                    break
            if final_dict:
                with open("%s_%s.json" % (output_file, lang_code), "w", encoding="utf-8") as f:
                    json.dump(final_dict, f)


if __name__ == "__main__":
    if True:
        convertCsvToRawJson()
        restructureJsonData()
