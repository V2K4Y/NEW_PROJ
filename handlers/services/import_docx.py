from pypandoc import convert_file
import hashlib, json, os, requests, sys, htmlmin


def chopSubStringFromString(thestring, subStringArr):
	# chopSubStringFromString Remove string at the beginning and at the end of the string:
	thestring = thestring.strip()
	for substr in subStringArr:
		while thestring.endswith(substr):
			thestring = thestring[:-len(substr)]
		while thestring.startswith(substr):
			thestring = thestring[len(substr):]
	return thestring


def importDoc(session_id , user_cookie , testData):
	# "import_doc" create a "datamap json" file in task queue folder and forward to pluggable_import
	L0_id					= testData['L0_id']
	L1_id					= testData['L1_id']
	L2_id					= testData['L2_id']
	L3_id					= testData['L3_id']
	L4_id					= testData['L4_id']
	test_name				= testData['test_name']
	section_name			= testData['section_name']
	duration				= testData['duration']
	lang_supported			= testData['lang_supported']
	positiveMarks			= testData['positiveMarks']
	negativeMarks			= testData['negativeMarks']
	origin_source			= testData['origin_source']		# store import origin source 
	import_file_name		= testData['docx_file_path']
	base_api_url			= testData['base_api_url']
	eg_hosttable_prefix		= testData['eg_hosttable_prefix']
	docx_file_folder_path	= testData['docx_file_folder_path']
	finalFname				= testData['finalFname']

	question_media_path = "%s/%s" %(os.getenv('QUESTION_MEDIA_PATH'), hashlib.md5(str.encode("%s%s%s" %(L0_id, L4_id, test_name))).hexdigest())
	
	docx_file_path = "%s%s" %(docx_file_folder_path, finalFname)
	html_file_path = "%s%s.html" %(docx_file_folder_path, finalFname)

	filters = ['pandoc-citeproc']
	pdoc_args = ['--mathml','--extract-media',question_media_path]
	output = convert_file(docx_file_path,
	                         to='html5',
	                         outputfile=html_file_path,
	                         extra_args=pdoc_args,
	                         filters=filters)

	with open(html_file_path, 'r', encoding='utf-8') as f:
		html_raw = f.read() # The generated HTML

	html = htmlmin.minify(html_raw, remove_empty_space=True)
	html = html.replace("<p>","")
	html = html.replace("</p>","<br />")

	questions = html.split('[Q]')	# Split all Question from html string

	question_arr = []


	temp_section = dict()
	temp_section['sec_name'] = { lang_supported : section_name }
	temp_section['positiveMarks'] = [positiveMarks]
	temp_section['negativeMarks'] = [negativeMarks]
	temp_section['sec_questions'] = []

	test_array_dump = dict()
	test_array_dump['lang_supported'] = [lang_supported]
	test_array_dump['sectional_timing'] = False
	test_array_dump['test_name'] = test_name
	test_array_dump['duration'] = duration
	test_array_dump['sections'] = []
	test_array_dump['l1'] = L1_id
	test_array_dump['l2'] = L2_id
	test_array_dump['l3'] = L3_id
	test_array_dump['origin_source'] = origin_source
	test_array_dump['sections'].append(temp_section)

	# get all question
	for question in questions:
		temp_sec_question = dict()

		temp_sec_question['max_marks'] = positiveMarks
		temp_sec_question['neg_marks'] = negativeMarks
		temp_sec_question['que'] = dict()

		if question == "":
			continue
		break_question = question.split('[ANS]')
		question_with_option = break_question[0].strip()
		extract_question_option = question_with_option.split('(a)') 
		question = extract_question_option[0].strip()
		question = chopSubStringFromString( question, [ '<br />', '<ol>', '<li>', '<br />' ] )

		option_temp = extract_question_option[1].strip()
		option_raw = option_temp

		start_ascii = 97
		next_ascii = start_ascii+1
		status = False
		options_arr = []
		answer_arr = []
		# Extract all options of the question
		while not status:
			extract_options = option_raw.split("("+chr(next_ascii)+")")
			next_ascii+=1
			option = extract_options[0]
			option = chopSubStringFromString( option, [ '<br />', '</ol>', '</li>' ] )
			option = "<p>%s</p>" % (option)
			options_arr.append(option)
			answer_arr.append("0")
			if len(extract_options) <= 1 :
				status = True
			else :
				option_raw = extract_options[1]

		answer_sol = break_question[1].strip()

		extract_answer_sol = answer_sol.split('[SOL]')
		answer = chopSubStringFromString(extract_answer_sol[0] , [ "<br />" ])
		answer = answer.strip()[0:1]
		answer_ascii_value = ord(answer)
		answer_index = abs(start_ascii - answer_ascii_value)

		answer_arr[answer_index] = "1"

		solution = extract_answer_sol[1].strip()
		solution = chopSubStringFromString(solution, [ '<br />' ])

		temp_arr = dict()
		temp_arr['question'] = "<p>%s</p>" % (question)
		temp_arr['options_arr'] = options_arr
		temp_arr['answer'] = answer_arr
		temp_arr['solution'] = "<p>%s</p>" % (solution)
		question_arr.append(temp_arr)

		q_lang = dict()
		q_answer = dict()

		q_lang[lang_supported] = dict()
		q_lang[lang_supported]['q_string'] = question
		q_lang[lang_supported]['q_option'] = options_arr
		q_answer['q_ans'] = answer_arr
		q_answer['q_exp'] = solution
		q_lang[lang_supported]['q_answer'] = q_answer
		q_lang[lang_supported]['answer_type'] = "single_select"

		temp_sec_question['que'] = q_lang

		temp_section['sec_questions'].append(temp_sec_question)


	test_json_dump = json.dumps(test_array_dump)	# Test Data is stored in this JSON

	data_map = dict()
	data_map['L0'] = L0_id
	data_map['L1'] = L1_id
	data_map['L2'] = L2_id
	data_map['L3'] = L3_id
	data_map['base_api_url'] = base_api_url
	data_map['user_cookie'] = user_cookie
	data_map['L5_name'] = [test_name]
	data_map['L4_name'] = [test_name]
	data_map['merge_five_opt'] = ["0"]
	data_map['shuffle_on'] = ["1"]
	data_map['json_val'] = [test_json_dump]
	data_map['Test_Langs'] = [[lang_supported]]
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
	importDoc(session_id , user_cookie , testData)
