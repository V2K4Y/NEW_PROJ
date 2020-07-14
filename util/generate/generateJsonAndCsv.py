import json, glob, os, csv


JSON_FOLDER_PATH = "../../static/json/raw_static_content_json/"           # Folder path of page text content json files
CSV_FOLDER_PATH = "../../static/json/raw_static_content_json/csv_files/"  # Folder path of csv files

with open("../../static/json/languages_map.json", encoding="utf-8") as f:
    LANGUAGES_MAP = json.load(f)


def convertJsonToCsv():
    """
    Convert json file into customized csv file format
    """

    for file in glob.glob("%s*.json" % JSON_FOLDER_PATH):
        with open(file) as json_file: 
            data = json.load(json_file) 
        available_langs_name = list(map(lambda lang_code: LANGUAGES_MAP[lang_code]["fullname"], data["available_langs"]))
        content = data["content"]

        # now we will open a file for writing 
        if not os.path.exists(CSV_FOLDER_PATH):
            os.makedirs(CSV_FOLDER_PATH)
        csv_file = file.replace("\\", "/").replace(JSON_FOLDER_PATH, CSV_FOLDER_PATH).replace(".json", ".csv")
        data_file = open(csv_file, 'w', newline='', encoding="UTF-16") 
        
        # create the csv writer object 
        csv_writer = csv.writer(data_file, delimiter="\t")         
        # Writing headers of CSV file 
        header_text = ["key"]
        header_text.extend(available_langs_name)
        csv_writer.writerow(header_text) 
        for key in content:
            text_content = [key]
            for lang_key in content[key].values():
                text_content.append(lang_key)
            # Writing data of CSV file 
            csv_writer.writerow(text_content) 
        print("CSV file has been generated at==============:", csv_file)
        data_file.close()


def convertCsvToRawJson():
    """
    Convert Csv format to json raw format to generate final json file
    """
    # Create a dict to map language full name with language code
    lang_code_with_name = dict(map(lambda lang_code: (LANGUAGES_MAP[lang_code]["fullname"], lang_code), LANGUAGES_MAP.keys()))
    for file in glob.glob("%s*.csv" % CSV_FOLDER_PATH):
        with open(file, "r", encoding="utf-16", newline='') as csv_file:
            csv_data = list(csv.reader(csv_file, delimiter="\t"))
            # Map language names with language code frome csv file
            available_langs = list(map(lambda lang_name: lang_code_with_name[lang_name], csv_data[0][1:]))
            content = {}
            for row in csv_data[1:]:
                dict_ds = {}
                if not row:
                    continue
                text_key = row[0]
                for idx, lang_data in enumerate(row[1:]):
                    # Filter csv string data into list data
                    if lang_data[0] == "[" and lang_data[len(lang_data)-1] == "]":
                        lang_data = lang_data.replace("['", "").replace("']", "")
                        lang_data = lang_data.split("', '")
                    dict_ds.update({available_langs[idx]: lang_data})
                content.update({text_key: dict_ds})
            json_file = file.replace(".csv", "_.json")
            json_file = file.replace("\\", "/").replace(CSV_FOLDER_PATH, JSON_FOLDER_PATH).replace(".csv", ".json")
            with open(json_file, "w", encoding="utf-8") as file:
                json.dump({"available_langs": available_langs, "content": content}, file)


def restructureJsonData():
    """
    Recreate json files for different languages
    """
    for file_name in glob.glob("%s*.json" % JSON_FOLDER_PATH):
        output_file = file_name.replace("raw_static_content_json", "final_static_text_json").replace(".json", "")
        output_folder = JSON_FOLDER_PATH.replace("raw_static_content_json", "final_static_text_json")
        if not os.path.exists(output_folder):
            os.makedirs(output_folder)
        with open(file_name, "r") as f:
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
        # convertCsvToRawJson()
        restructureJsonData()
