from pypandoc import convert_file
import hashlib, json, os, requests, sys
from shutil import rmtree
import csv
import bs4

def update_import_status(import_id, import_status, import_msg, user_cookie, base_api_url):
	'''
		if import_status = 0  :  pending state
		if import_status = 1  :  processing state
		if import_status = 2  :  success state
		if import_status = 3  :  error state
	'''
	url = '%swl_admin/content/import_from_doc?action=update_import_status' %(base_api_url)
	data = {
				"import_status": import_status,
				"import_id": import_id,
				"import_msg": import_msg
			}
	cookies = {
				"eg_user": user_cookie
			}
	headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.110 Safari/537.36' }
	response = requests.post( url, headers=headers, data=data , cookies=cookies)


def chopSubStringFromString(thestring, subStringArr):
	# chopSubStringFromString Remove string at the beginning and at the end of the string:
	thestring = thestring.strip()
	for substr in subStringArr:
		while thestring.endswith(substr):
			thestring = thestring[:-len(substr)]
		while thestring.startswith(substr):
			thestring = thestring[len(substr):]
	return thestring


def removeScriptTags( text ):
	soup = bs4.BeautifulSoup( text, "html.parser" )
	[s.extract() for s in soup('script')]
	return str( soup )

def csvExtracter(csv_file_folder_path, positiveMarks, negativeMarks, idx, lang_supported, base_api_url, section_name, lang_iteration, temp_sec_questions):
	section_ques = []
	with open(csv_file_folder_path, 'r', encoding='utf-8') as csvfile:
		file_reader = csv.reader(csvfile, delimiter=',', escapechar='\\', quotechar='"')
		next(file_reader)
		for index, row in enumerate(file_reader):
			question = removeScriptTags(row[0])
			exp = removeScriptTags(row[6])
			answer = removeScriptTags(row[7])
			
			if question == "":
				import_msg = "Question Not available In CSV file for section %s." % section_name[idx]
				update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
				rmtree(csv_file_folder_path)
				return

			options = list()
			for i in range(1,6):
				if row[i] == "":
					break
				options.append(removeScriptTags(row[i]))

			if len(options) < 1:
				import_msg = "Option not available in question %s of section %s" % (index + 1, section_name[idx])
				update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
				rmtree(csv_file_folder_path)
				return
			
			if lang_iteration == 1:
				temp_arr = {
					'max_marks': positiveMarks[idx][0],
					'neg_marks': negativeMarks[idx][0],
					'que': dict()
				}
			else:
				temp_arr = temp_sec_questions[index]

			temp_arr['que'][lang_supported] = {
				'q_option' : options,
				'q_string' : question,
				'q_answer' : {'q_exp':exp},
				'answer_type' : "single_select"
			}
			
			answer_arr = list()
			if answer:
				answer_arr = ['0'] * len(options) # it creates a list with "0" according to the options length
				answer_index = int(answer) - 1
				if answer_index < len(options):
					answer_arr[int(answer) - 1] = '1'
				else:
					import_msg = "Invalid answer in question %s of section %s" % (index + 1, section_name[idx])
					update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
					rmtree(csv_file_folder_path)
					return
			else:
				import_msg = "Answer Not available in question %s of section %s" % (index + 1, section_name[idx])
				update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
				rmtree(csv_file_folder_path)
				return
			
			temp_arr['que'][lang_supported]['q_answer']['q_ans'] = answer_arr
			section_ques.append(temp_arr)
	return section_ques

def importDoc(session_id , user_cookie , testData):
	def isNotJpgPngFormat(text):
		# Here we are checking that extension of image is in ('jpg', 'jpeg', 'png') or not.
		# We are doing this because some formats like .emf are creating issue on browser.
		soup = bs4.BeautifulSoup( text, "html.parser" )
		all_image_tag = soup.find_all( 'img' )
		for tag in all_image_tag:
			if tag['src'].split('.')[-1].lower() not in ['jpg', 'jpeg', 'png']:
				return True
		return False
	# "import_doc" create a "datamap json" file in task queue folder and forward to pluggable_import
	# In below extracted variables section_name, positiveMarks, negativeMarks, finalFname_list are arrays and their length is equal to the
	# number of sections user uploaded the docx for.
	L0_id                    = testData['L0_id']
	L1_id                    = testData['L1_id']
	L2_id                    = testData['L2_id']
	L3_id                    = testData['L3_id']
	L4_id                    = testData['L4_id']
	test_name                = testData['test_name']
	section_name            = testData['section_name']
	duration                = testData['duration']
	lang_supported            = testData['lang_supported']
	positiveMarks            = testData['positiveMarks']
	negativeMarks            = testData['negativeMarks']
	origin_source            = testData['origin_source']        # store import origin source 
	base_api_url            = testData['base_api_url']
	eg_hosttable_prefix        = testData['eg_hosttable_prefix']
	docx_file_folder_path    = testData['docx_file_folder_path']
	finalFname_list            = testData['finalFname_list']
	languages_map            = testData['languages_map']
	section_wise_optional_questions_list = testData[
        "section_wise_optional_questions_list"
    ]


	test_array_dump = dict()
	test_array_dump['lang_supported'] = lang_supported
	test_array_dump['sectional_timing'] = False
	test_array_dump['test_name'] = test_name
	test_array_dump['duration'] = duration
	test_array_dump['sections'] = list()
	test_array_dump['l1'] = L1_id
	test_array_dump['l2'] = L2_id
	test_array_dump['l3'] = L3_id
	test_array_dump['origin_source'] = origin_source

 
	# Create the sections data for the test
	for idx in range(len(section_name)):
		# If multiple DOCX files are getting imported, then the media dump folder should also change with test section
		# because filename remains the same as pandoc always starts image names from 1, 2, ...
		question_media_path = "%s/%s" %(os.getenv('QUESTION_MEDIA_PATH'), hashlib.md5(str.encode("%s%s%s%s" %(L0_id, L4_id, test_name, idx))).hexdigest())
		# Create a dict to store data for the current section
		temp_section = dict()
		temp_section['sec_name'] = section_name[idx]
		temp_section["optional_que_in_sec"] = section_wise_optional_questions_list[idx]
		temp_section['positiveMarks'] = positiveMarks[idx]
		temp_section['negativeMarks'] = negativeMarks[idx]
		temp_section['sec_questions'] = list()
		# We run this loop for each section and extract section JSON from DOCX file.
		lang_iteration = 1
		for lang_code in lang_supported:
			docx_file_path = "%s%s" %(docx_file_folder_path, finalFname_list[idx][lang_code])

			html_file_path = "%s%s.html" %(docx_file_folder_path, finalFname_list[idx][lang_code])

			try:
				if origin_source == "Docx":
					pdoc_args = ['--mathml', '--citeproc', '--extract-media', question_media_path]
					output = convert_file(docx_file_path,to='html5', outputfile=html_file_path, extra_args=pdoc_args)
			except:
				import_msg = "Docx not converted into HTML of section %s of %s language." % (section_name[idx][lang_code], languages_map[lang_code])
				rmtree(docx_file_folder_path)
				update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
				return

			if origin_source == "Docx":
				with open(html_file_path, 'r', encoding='utf-8') as f:
					html = f.read() # The generated HTML

				html = html.replace("\n"," ").replace("<p>","")
				html = html.replace("</p>","<br />")

				if html.find('[Q]') < 0:
					import_msg = "Question Not available In Docx file for section %s of %s language." % (section_name[idx][lang_code], languages_map[lang_code])
					rmtree(docx_file_folder_path)
					update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
					return

				questions = html.split('[Q]')    # Split all Question from html string
				question_arr = list()

				# get all question
				qno = 0
				for question in questions[1:]:
					if question == "":
						continue

					break_question = question.split('[ANS]')
					if len(break_question) == 1:
						import_msg = "Answer Not available in question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					question_with_option = break_question[0].strip()
					extract_question_option = question_with_option.split('(a)')

					if len(extract_question_option) == 1:
						import_msg = "Option not available or not started with (a) in question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					question = extract_question_option[0].strip()
					question = chopSubStringFromString( question, [ '<br />', '<ol>', '<li>', '<br />', '<strong>', '</strong>' ] )
					if question == '':
						import_msg = "Empty or icorrectly placed image of question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					option_temp = extract_question_option[1].strip()
					option_raw = option_temp

					start_ascii = 97
					next_ascii = start_ascii + 1
					status = False
					options_arr = list()
					answer_arr = list()
					# Extract all options of the question
					while not status:
						extract_options = option_raw.split("("+chr(next_ascii)+")")
						next_ascii += 1
						option = extract_options[0]
						option = chopSubStringFromString( option, [ '<br />', '</ol>', '</li>', '<strong>', '</strong>' ] )
						option = "<p>%s</p>" % (option)
						options_arr.append(option)
						answer_arr.append("0")
						if len(extract_options) <= 1 :
							status = True
						else :
							option_raw = extract_options[1]

					answer_sol = break_question[1].strip()

					extract_answer_sol = answer_sol.split('[SOL]')
					answer = extract_answer_sol[0].encode('ascii', 'ignore').decode()
					answer = chopSubStringFromString(answer , [ "<br />", "<strong>", "</strong>" ])
					answer = answer.strip()[0:1]
					if answer == '':
						import_msg = "Answer not available in question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					answer_ascii_value = ord(answer)
					answer_index = abs(start_ascii - answer_ascii_value)

					if answer_index >= len(answer_arr):
						import_msg = "Invalid answer in question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					answer_arr[answer_index] = "1"

					solution = ''
					if len(extract_answer_sol) > 1:
						solution = "<p>%s</p>" % (extract_answer_sol[1].strip())
					solution = chopSubStringFromString(solution, [ '<br />', '<strong>', '</strong>' ])

					temp_arr = dict()
					temp_arr['question'] = "<p>%s</p>" % (question)
					temp_arr['options_arr'] = options_arr
					temp_arr['answer'] = answer_arr
					temp_arr['solution'] = solution
					question_arr.append(temp_arr)

					if isNotJpgPngFormat(question):
						import_msg = "Invalid image format in question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					for option in options_arr:
						if isNotJpgPngFormat(option):
							import_msg = "Invalid image format in options of question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
							rmtree(docx_file_folder_path)
							update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
							return

					if isNotJpgPngFormat(solution):
						import_msg = "Invalid image format in solution of question %s of section %s of %s language." % (qno + 1, section_name[idx][lang_code], languages_map[lang_code])
						rmtree(docx_file_folder_path)
						update_import_status(session_id, 3, import_msg, user_cookie, base_api_url)
						return

					q_lang = dict()
					q_answer = dict()

					q_lang[lang_code] = dict()
					q_lang[lang_code]['q_string'] = question
					q_lang[lang_code]['q_option'] = options_arr
					q_answer['q_ans'] = answer_arr
					q_answer['q_exp'] = solution
					q_lang[lang_code]['q_answer'] = q_answer
					q_lang[lang_code]['answer_type'] = "single_select"

					if lang_iteration == 1:
						temp_sec_question = dict()

						temp_sec_question['max_marks'] = positiveMarks[idx][0]
						temp_sec_question['neg_marks'] = negativeMarks[idx][0]
						temp_sec_question['que'] = dict()

						temp_sec_question['que'] = q_lang
						temp_section['sec_questions'].append(temp_sec_question)
					else:
						temp_sec_question = temp_section['sec_questions'][qno]
						temp_sec_question['que'][lang_code] = q_lang[lang_code]
					qno += 1

			elif origin_source == "Csv":
				temp_sec_questions_list = list()
				temp_sec_questions_list = csvExtracter(docx_file_path, positiveMarks, negativeMarks, idx, lang_code, base_api_url, section_name, lang_iteration, temp_section['sec_questions'])
				temp_section['sec_questions'] = temp_sec_questions_list

			lang_iteration += 1

		test_array_dump['sections'].append(temp_section)

	test_json_dump = json.dumps(test_array_dump)    # Test Data is stored in this JSON
	data_map = dict()
	data_map['L0'] = L0_id
	data_map['L1'] = L1_id
	data_map['L2'] = L2_id
	data_map['L3'] = L3_id
	data_map['L4'] = L4_id
	data_map['base_api_url'] = base_api_url
	data_map['user_cookie'] = user_cookie
	data_map['L5_name'] = [test_name]
	data_map['L4_name'] = [testData['L4_name']]
	data_map['merge_five_opt'] = ["0"]
	data_map['shuffle_on'] = ["1"]
	data_map['json_val'] = [test_json_dump]
	data_map['Test_Langs'] = [lang_supported]
	data_map_json_dump = json.dumps(data_map)

	json_file_name = "data_map.json"

	pluggable_import_queue_path = os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH")
	json_path = "%s/%s/" % (pluggable_import_queue_path, session_id)

	if not os.path.exists(json_path):
		os.mkdir(json_path)

	json_file_address = json_path+json_file_name
	with open(json_file_address, 'w') as f:
		f.write( data_map_json_dump )

	data = {
		'session_id': session_id,
		'eg_hosttable_prefix' : eg_hosttable_prefix,
		'user_cookie' : user_cookie
		}
	# send request to import json usin pluggable_import API
	agent_url = 'http://localhost:%s/process_queues/pluggable_import' % os.getenv('BROADCAST_AGENT_PORT')
	requests.post( agent_url, data=data )

if __name__ == "__main__":
	session_id = sys.argv[1]
	user_cookie = sys.argv[2]
	testDataJson = sys.argv[3]
	testData = json.loads(testDataJson)
	try:
		importDoc(session_id, user_cookie, testData)
	except:
		import_msg = "Invalid data in the file."
		update_import_status(session_id, 3, import_msg, user_cookie, testData['base_api_url'])
		rmtree(testData['docx_file_folder_path'])
