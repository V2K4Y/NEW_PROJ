import requests
import json
import sys
import cv2
import numpy as np
import re
import bs4
from bs4 import Tag
from io import BytesIO
import shutil, os
import traceback
# from eg_settings import *

L0=""
L1=""
L2=""
L3=""
L4=""

grd_L2_name="*"
grd_L3_name="*"
log_file_path="../"
defined_test_name = ""

hindi_only = False
english_only = False
create_new_L4_if_exists = False
create_defined_L4_name = False # if it is False L4 and L5 will be of same name
squash_five_options_into_four = False
defined_L4_name = ""
origin_source = "grd"
access_code = "57f84228617"
total_questions_without_option = 0
enable_sectional_timing = False
disable_shuffling = False
Eg_Lang_Supported = []

base_api_url = ""
user_cookie = ""
image_timeout_log = []
current_exam_name = ""
current_section = 0
current_question_num = 0
current_element = ""
language_id = 0
create_new_exam = True
adding_internal_content_style = False

HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.110 Safari/537.36' }



def submit_question( L0, L1, L2, L3, L4, L5, L5_Section, question, options, correct_option, explanation, positiveMarks, negativeMarks, lang_code, sections_q_num, first_call, answer_type, q_passage, sol_passage):
	L0 = str(L0)
	L1 = str(L1)
	L2 = str(L2)
	L3 = str(L3)
	L4 = str(L4)
	L5 = str(L5)
	L5_Section = str(L5_Section)
	positiveMarks=str(positiveMarks)
	negativeMarks=str(negativeMarks)
	all_image_files = []
	global current_element
	global language_id 
	global access_code
	global squash_five_options_into_four
	language_id = lang_code
	current_element = "question"
	image_files, question=extract_images_from_text_( question )
	if len( image_files ) > 0:
		all_image_files = all_image_files + image_files
	current_element = "explanation"
	image_files, explanation=extract_images_from_text_( explanation )
	if len( image_files ) > 0:
		all_image_files = all_image_files + image_files
	cookies = { "eg_user":user_cookie }
	data = { "L0":L0, "L1":L1, "L2":L2, "L3":L3, "L4":L4, "L5":L5, "L5_Section": L5_Section, "max_marks": positiveMarks, "neg_marks": negativeMarks, "question": question, "explanation":explanation, "lang_code": str( lang_code ) }
	if answer_type == "single_select" :
		print( "answer type is single " )
		# squashing five options into four
		if squash_five_options_into_four :
			print( "▌▌▌squashing▌▌▌" )
			if len( options ) > 4 :
				if correct_option.index( "1" ) == 4 :
					correct_option = [ "0", "0", "0", "1" ]
					options[3] = options[4]
					options.pop()
				else :
					options.pop()
		# squashing five options into four ends
		opt_ind = 0
		data[ "qa_template" ] = "1"
		# Options should be list[str]
		correct_option = list(map(str, correct_option))
		data[ "answer" ] = correct_option.index( "1" )
		while opt_ind < len(options) :	
			current_element = "option"+str(opt_ind + 1)
			image_files, options[ opt_ind ]=extract_images_from_text_( options[ opt_ind ] )
			if len( image_files ) > 0:
				all_image_files = all_image_files + image_files
			opt_ind += 1
		data["options"] = options
	elif answer_type == "range" :
		data[ "qa_template" ] = "4"
		data[ "min_ans" ] = correct_option[ 'min' ]
		data[ "max_ans" ] = correct_option[ 'max' ]
	elif answer_type == "input" :
		if str(correct_option).replace( '.', '', 1 ).isdigit() :
			data[ "qa_template" ] = "4" # subjective numeric case
			data[ "min_ans" ] = correct_option
			data[ "max_ans" ] = correct_option
		else :
			print( "Non numeric input type question" )
			# input( "here here" )
			data[ "qa_template" ] = "5" # subjective non numeric case
			data[ "ans" ] = correct_option
	if access_code != "" :
		data[ "access_code" ] = access_code
	if first_call == False :
		data[ "q_no" ] = str( sections_q_num )
	
	data["passage"] = q_passage
	data["sol_passage"] = sol_passage
	data["edit_delete_passage"] = ""
	data["edit_delete_explanation_passage"] = ""
	if q_passage != "":
		data["edit_delete_passage"] = 1

	if sol_passage != "":
		data["edit_delete_explanation_passage"] = 1
		
	global url
	if len( all_image_files ) > 0:
		r=requests.post( url, cookies=cookies, data=data, files=all_image_files )
	else:
		r=requests.post( url, cookies=cookies, data=data )
	# responded_cookie=r.cookies
	# input( "Enter Something" )
	if "<html" not in r.text :
		raise Exception( 'Exception occured = '+ r.text )
	elif r.status_code != 200 and r.status_code != 301 and r.status_code != 302 :
		raise Exception( 'Exception occured = '+ str( r.status_code ) + r.text )
	print( "inserted" )
	r.connection.close()

def remove_internal_style_tag( text ):
	soup = bs4.BeautifulSoup( text, "html.parser" )
	if not adding_internal_content_style:
		all_style_tag = soup.find_all( 'style' )
		files = []
		for tag in all_style_tag:
			text_span = Tag( soup, name="span" )
			text_span.insert( 0, "" )
			tag.replaceWith( text_span )
	return re.sub( r"</font[^>]*>", "", re.sub( r"<font[^>]*>", "", str( soup ) ) ).replace( "�", "&times;" ).replace( "&apos;","'" )

def read_json_file_and_submit( start, limit, base_api_url, import_id, user_cookie ):
	global total_questions_without_option
	global paper_index, create_new_exam
	global files_content, Eg_Lang_Supported
	# global image_timeout_log
	index = start
	while index < start+limit and index < len( files_content ):
		test_name = ""
		section_name = ""
		curr_exam_json = json.loads( json.loads( files_content[ index ] ) )
		check_var = is_grd_check_L1_name_L2_name_correct( curr_exam_json )
		if check_var is False:
			print( "Skipping file "+ str( json.loads( files_content[ index ] ) ) )
			index+=1
			continue
		curr_exam_json[ "lang_supported" ] = Eg_Lang_Supported
		if ( create_new_exam ) :
			result = create_exams_and_sections_for_exams(curr_exam_json)
			if result is False:
				# "No section or questions found"
				index += 1
				continue
			section_name, test_name = result
		print( "paper created with name = " + test_name )
		glob_read_question( curr_exam_json, section_name, test_name, base_api_url, import_id, user_cookie )
		index+=1
		paper_index +=1
	print( image_timeout_log )
	print( "total questions without options = " + str( total_questions_without_option ) )
	# print_log_file( "image_timeout.log", image_timeout_log )


def print_log_file( file_name, file_content ):
	global log_file_path
	f = open( log_file_path+file_name, "a" )
	f.write( file_content + "\r\n" )
	f.close()

def is_grd_check_L1_name_L2_name_correct( file_content ):
	# with io.open( current_file, "r", encoding="utf-8" ) as file:
	# 	file_content=file.read()
	# current_json=json.loads( file_content )
	# current_json=current_json["json_val"]
	current_json = file_content
	L2_name=current_json[ "l2" ]
	L3_name=current_json[ "l3" ]
	exam_name=current_json[ "test_name" ]
	global grd_L2_name
	global grd_L3_name
	global grd_exam_name
	if ( grd_L2_name != "*" and grd_L2_name not in L2_name ):
		return False
	if ( grd_L3_name != "*" and grd_L3_name not in L3_name ):
		return False
	if ( grd_exam_name != "*" and grd_exam_name not in exam_name ):
		return False
	return True

def atoi( text ):
	return int(text) if text.isdigit() else text

def natural_keys( text ):
	return [ atoi(c) for c in re.split('(\d+)', text) ]

def create_exams_and_sections_for_exams( file_content ):
	# with io.open( current_file, "r", encoding="utf-8" ) as file:
	# file_content=file.read()
	# current_json=json.loads( file_content )
	current_json = file_content
	l3=current_json[ "l3" ]
	if ( l3 == "" ):
		l3="Exams"
	L1_name=current_json[ "l1" ]
	L2_name=current_json[ "l2" ]
	L3_name=l3
	is_paper_bilingual = False
	# if len( current_json[ "alternateLangs" ] ) > 0 :
	# 	if ( "hi" in current_json[ "alternateLangs" ] ) :
	# 		is_paper_bilingual = True
	# supported_langs = []
	# for langs in current_json[ "supportedLangData" ]:
	# 	if langs == "en" :
	# 		supported_langs.append( "1" )
	# 	elif langs == "hi" :
	# 		supported_langs.append( "2" )
	supported_langs = current_json[ "lang_supported" ]
	global L0
	global L1
	global L2
	global L3
	global L4
	global hindi_only
	global english_only
	global create_new_L4_if_exists
	global create_defined_L4_name
	global defined_L4_name
	all_sections=current_json[ "sections" ]
	test_name=current_json[ "test_name" ]
	global paper_index
	test_name=test_name.replace( "2018 ", "" ).replace( "2018:", ":" ).replace( "(FREE)", "" ).replace( "(Based On NCERT)", "" ).replace( "Previous Year ", "" ).strip()
	global defined_test_name
	if len( defined_test_name ) > 0 :
		test_name = defined_test_name.replace( "$$$", str( paper_index ) )
	L4_name = test_name

	# Create L4 or put under existing L4
	if create_defined_L4_name or (hindi_only is False and english_only is False):
		L4_name = defined_L4_name
	if create_defined_L4_name is False:
		L4_name = test_name
	is_created_ = get_level_id_under(4, L3, L4_name)
	if create_new_L4_if_exists is True:
		if is_created_ != -1:
			L4_name += " ( updated )"
		is_created_ = get_level_id_under(4, L3, L4_name)
		if is_created_ != -1:
			L4_name += " ( updated )"
	if is_created_ == -1:
		create_l4_for_name_under(L0, L1, L2, L3, L4_name)
	L4 = get_level_id_under(4, L3, L4_name)

	test_duration = current_json[ "duration" ]
	sections = []
	index = 0
	global enable_sectional_timing
	if current_json[ "sectional_timing" ] == True :
		enable_sectional_timing = True
	for index_value in all_sections:
		if "sec_questions" not in index_value or not index_value["sec_questions"]:
			continue
		current_section_data = {
			"name": index_value[ "sec_name" ],
			"positiveMarks": index_value["positiveMarks"],
			"negativeMarks": index_value["negativeMarks"],
		}
		if "optional_que_in_sec" in index_value:
			current_section_data["optional_que_in_sec"] = index_value["optional_que_in_sec"]
		if enable_sectional_timing :
			current_section_data[ "sec_time" ] = index_value[ "sec_time" ]
		sections.append(current_section_data)
		index+=1
	if not sections:
		# "No section or questions found"
		return False
	is_created_ = get_l5_id_from_name( L4, test_name )
	if is_created_ != -1:
		test_name += " ( updated )"
	is_created_ = get_l5_id_from_name( L4, test_name )
	if is_created_ != -1:
		test_name += " ( updated )"
	paper_details = {
        "test_name": test_name,
        "duration": test_duration,
        "lang_supported": supported_langs,
    }

	if "source_file_name" in current_json:	# Optionally add source file name
		paper_details["source_file_name"] = current_json["source_file_name"]

	create_L5_paper( L0, L1, L2, L3, L4, sections, paper_details )
	return L4_name, test_name

def glob_read_question( file_content, new_L4_name, new_test_name, base_api_url, import_id, user_cookie ) :
	global total_questions_without_option
	# with io.open( current_file, "r", encoding="utf-8" ) as file:
	# file_content = file.read()
	# current_json = json.loads( file_content )
	current_json = file_content
	l3 = current_json[ "l3" ]
	if ( l3 == "" ):
		l3 = "Exams"
	key1 = current_json[ "l1" ]
	key2 = current_json[ "l2" ]
	key3 = l3
	global L0
	global L1
	global L2
	global L3
	global L4
	test_name=current_json[ "test_name" ]
	test_name=test_name.replace( "2018 ", "" ).replace( "2018:", ":" ).replace( "(FREE)", "" ).replace( "(Based On NCERT)", "" ).replace( "Previous Year ", "" ).strip()
	if len( defined_test_name ) > 0 :
		test_name = defined_test_name.replace( "$$$", str(paper_index) )
	############## IBPS RRB Office Assistant Main ONLY ##############
	# test_name = "RRB Office Assistant Mock-"+str(paper_index)
	############## IBPS RRB Office Assistant Main ONLY ENDS ##############
	l4_section_name = test_name
	if ( test_name != new_test_name and new_test_name != "" ):
		test_name = new_test_name
	if L4 is None and new_L4_name != "":
		l4_section_name = new_L4_name
		L4 = get_level_id_under( 4, L3, l4_section_name )
	global hindi_only
	global english_only
	L5 = get_level_id_under( 5, L4, test_name )

	url = '%swl_admin/content/import_from_doc?action=update_l5_id' %(base_api_url)
	data = {
				"L5_id": L5,
				"import_id": import_id
			}
	cookies = {
				"eg_user": user_cookie
			}
	response = requests.post( url, headers=HEADERS, data=data , cookies=cookies)

	all_sections = current_json[ "sections" ]
	index = 0
	is_paper_bilingual = False
	supported_langs = current_json[ "lang_supported" ]
	for index_value in all_sections:
		current_section_name = index_value[ "sec_name" ]
		# input( "section name list is " )
		section_questions = all_sections[ index ][ "sec_questions" ]
		this_question_num=0
		sections_q_num=0
		q_index=0
		for question_index in section_questions :
			# ques_id = str( ques_id )
			# question = current_json[ "data" ][ "mockTestQuesLinks" ][ ques_id ][ "text" ]
			hindi_question = ""
			hindi_description = ""
			hindi_solution = ""
			hindi_options = []
			options = []
			first_submit_call = True
			for lang_id in supported_langs:
				pickup_lang_id = (
					lang_id if lang_id in section_questions[q_index]["que"] else "1"
				)

				if "q_passage" in section_questions[q_index]["que"][pickup_lang_id]:
					q_passage = section_questions[q_index]["que"][pickup_lang_id]["q_passage"]
				else:
					q_passage = ""

				if "sol_passage" in section_questions[q_index]["que"][pickup_lang_id]:
					sol_passage = section_questions[q_index]["que"][pickup_lang_id]["sol_passage"]
				else:
					sol_passage = ""

				q_string = section_questions[q_index]["que"][pickup_lang_id]["q_string"]
				q_options = section_questions[q_index]["que"][pickup_lang_id]["q_option"]
				q_answer = section_questions[q_index]["que"][pickup_lang_id]["q_answer"]
				answer_type = section_questions[q_index]["que"][pickup_lang_id]["answer_type"]
				if answer_type == "single_select":
					correct_option = q_answer["q_ans"]
				elif answer_type == "range":
					correct_option = q_answer["q_ans"]
				elif answer_type == "input":
					correct_option = q_answer["q_ans"]
				solution = q_answer["q_exp"]
				positiveMarks = section_questions[q_index]["max_marks"]
				negativeMarks = section_questions[q_index]["neg_marks"]
				section_default_name = current_section_name[pickup_lang_id]
				section_id = get_section_id_from_section_name(L5, section_default_name)
				# input( "Enter something" )
				submit_question(
				    L0,
				    L1,
				    L2,
				    L3,
				    L4,
				    L5,
				    section_id,
				    q_string,
				    q_options,
				    correct_option,
				    solution,
				    positiveMarks,
				    negativeMarks,
				    str(lang_id),
				    q_index,
				    first_submit_call,
				    answer_type,
				    q_passage,
				    sol_passage,
				)
				first_submit_call = False
			q_index+=1
		index+=1

def remove_anchor_tags( text ):
	soup = bs4.BeautifulSoup( text, "html.parser" )
	[s.extract() for s in soup('a')]
	return str( soup )

def extract_images_from_text_( text ):
	text = remove_internal_style_tag( text )
	text = re.sub("(<!--.*?-->)", "", text, flags=re.DOTALL)
	text = text.replace( "<p></p>", "" )
	text = text.replace( "<p> </p>", "" )
	text = text.replace( "<span></span>", "" )
	text = text.replace( "	", "" )
	text = remove_anchor_tags( text )
	text = text.replace( "र्इ", "ई" )
	while "  " in text:
		text = text.replace( "  ", " " )
	soup = bs4.BeautifulSoup( text, "html.parser" )
	# Find and remove all "wrong-correct-wrap" spans as these are creating issue while importing from adda247
	wrong_correct_wrap = soup.find_all("span", class_="wrong-correct-wrap")
	if wrong_correct_wrap:
		for span in wrong_correct_wrap:
			span.decompose()
	all_spans = soup.find_all("span")
	for span in all_spans:
        # Remove the prefix "Question: " from the question text
		if span.get_text().startswith("Question: "):
			span.string = span.get_text().replace("Question: ", "")
        # Remove the prefix "A ", "B ", "C ", "D ", "E ", "F ", "G " from the options
		if span.get_text().startswith(("A ", "B ", "C ", "D ", "E ", "F ", "G ")):
			span.string = span.get_text()[2:]
        # Remove the prefix "1. ", "2. ", "3. ", "4. ", "5. ", "6. ", "7. ", "8. ", "9. " from the options
		if span.get_text().startswith(("1. ", "2. ", "3. ", "4. ", "5. ", "6. ", "7. ", "8. ", "9. ")):
			span.string = span.get_text()[3:]
	# If the soup has more than 4 ul tags then remove the last 2 ul tags
	all_ul_tags = soup.find_all("ul")
	if len(all_ul_tags) == 4:
		for ul_tag in all_ul_tags[2:]:
			ul_tag.decompose()
	# Remove ul tags from outside while keeping the inner html
	all_ul_tags = soup.find_all("ul")
	for ul_tag in all_ul_tags:
		ul_tag.unwrap()
	# Remove div with class "ref-heading"
	ref_heading = soup.find_all("div", class_="ref-heading")
	for div in ref_heading:
		div.decompose()
	all_image_tag = soup.find_all( 'img' )
	files = []
	for tag in all_image_tag:
		image_link = tag[ 'src' ]
		try:
			print( "fetching image 1st timeout : "+ image_link )
			if "//" not in image_link :
				image_link = "//"+image_link
			if "http:" not in image_link and "https:" not in image_link :
				image_link = "http:"+image_link
			response = requests.get( image_link, headers=HEADERS, timeout=10 )
			if ( is_test_book_image( image_link ) ) :
				img = remove_testbook_watermark( response.content )
			else :
				img = BytesIO( response.content )
			image_splt = image_link.split( "/" )
			image_name = image_splt[ len( image_splt ) - 1 ]
			image_name = image_name.split( "?" )[0]
			text_span = Tag( soup, name="span" )
			text_span.insert( 0, "{{"+image_name+"}}" )
			tag.replaceWith( text_span )
			files.append( ( 'attachments', ( image_name, img ) ) )
		except:
			try:
				print( "fetching image 2nd timeout : "+ image_link )
				response = requests.get( image_link, headers=HEADERS, timeout=10 )
				img = BytesIO( response.content )
				image_splt = image_link.split( "/" )
				image_name = image_splt[ len( image_splt ) - 1 ]
				image_name = image_name.split( "?" )[0]
				text_span = Tag( soup, name="span" )
				text_span.insert( 0, "{{"+image_name+"}}" )
				tag.replaceWith( text_span )
				files.append( ( 'attachments', ( image_name, img ) ) )
			except:
				global current_exam_name
				global current_section 
				global current_question_num
				global current_element
				global image_timeout_log
				global language_id
				language = "language_id = "+str(language_id)
				if ( language_id == 1 ):
					language = "English"
				elif ( language_id == 2 ):
					language = "Hindi"
				elif ( language_id == 3 ):
					language = "Bi Lingual"
				image_timeout_log.append({"exam_name":current_exam_name, "section_num": current_section, "question_num": current_question_num, "element": current_element, "image_link": image_link, "language": language })
				print_log_file( "image_timeout.log", "exam_name : "+str(current_exam_name)+", section_num : "+ str(current_section)+", question_num : "+ str(current_question_num)+", element : "+ str(current_element) + ", image_link : "+ str( image_link ) + ", language : " + language )
	return files, str( soup )


def is_json_format( text ):
	try:
		json_object = json.loads( text )
	except ValueError:
		return False
	return True

def get_level_id_under( level, parent_id, level_name ):
	global origin_source
	global access_code
	api_link=base_api_url+"admin/updateAjaxL"+str(level)+"?L"+str( level-1 )+"_id="+str(parent_id)
	cookies={ "zarget_visitor_info":'%7B%7D', "eg_user":user_cookie }
	if origin_source != "" :
		api_link += "&origin_source="+origin_source
	if access_code != "" :
		api_link += "&access_code="+access_code
	r=requests.get( api_link, cookies=cookies )
	r.connection.close()
	json_response=json.loads( r.text )
	for current_sub_level in json_response:
		if level_name.strip() == current_sub_level[1].strip():
			return current_sub_level[ 0 ]
	return -1


def create_l4_for_name_under( l0_id, l1_id, l2_id, l3_id, l4_name ):
	api_link=base_api_url+"wl_admin/content/add_categories"
	cookies={ "zarget_visitor_info":'%7B%7D', "eg_user":user_cookie }
	data={"level_val":4,"level_name":l4_name,"l2_id":int(l2_id),"l3_id":int(l3_id)}
	r=requests.post( api_link, cookies=cookies, data=json.dumps(data, ensure_ascii=False).encode('utf-8') )
	# if "<html" not in r.text:
	# 	raise Exception( 'Exception occured = '+ r.text )
	r.connection.close()

def create_L5_paper( L0, L1, L2, L3, L4, sections, paper_details ):
	create_exam_link=base_api_url+"wl_admin/content/add_test"
	global origin_source, enable_sectional_timing, disable_shuffling
	data = {
        "L0": L0,
        "L1": L1,
        "L2": L2,
        "L3": L3,
        "L4": str(L4),
        "test_name": paper_details["test_name"],
        "duration": paper_details["duration"],
        "origin_source": origin_source,
    }
	
	if "source_file_name" in paper_details:  # Optionally add source file name
		data["source_file_name"] = paper_details["source_file_name"]
	
	langs_supported = paper_details[ "lang_supported" ]
	data[ "lang_supported" ] = langs_supported
	section_index=0
	if ( enable_sectional_timing ) :
		data[ "enable_sec_timing" ] = "1"
	for sec_idx, section in enumerate(sections):
		# Setting the items for the optional questions in section
		if "optional_que_in_sec" in section and section["optional_que_in_sec"]:
			# Marking the test as having optional questions
			data["optional_que_in_sec"] = "1"
			# Marking the section as having optional questions
			data["toggle_optional_que_in_sec_%s" % sec_idx] = "1"
			# Setting the number of optional questions in the section
			data["mx_que_attempt_%s" % sec_idx] = section["optional_que_in_sec"]

		for lang_id in langs_supported:
			section_name = section["name"].get(lang_id, section["name"].get("1"))
			data.update({"sect_name_%s_%s" % (section_index, lang_id): section_name})
		data.update({ "mark_pos_" + str( section_index ) : section[ "positiveMarks" ] })
		data.update({ "mark_neg_" + str( section_index ) : section[ "negativeMarks" ] })
		if ( disable_shuffling ) :
			data.update({ "disable_shuffling_" + str( section_index ) : "1" })
			print( "shuffling Disabled" )
		else : 
			print( "shuffling Enabled" )
		if ( enable_sectional_timing ) :
			data.update({ "sec_time_" + str( section_index ) : section[ "sec_time" ] })
		section_index+=1
	cookies = { "zarget_visitor_info":'%7B%7D', "eg_user":user_cookie }
	r = requests.post( create_exam_link, cookies=cookies, data=data )
	# if "<html" not in r.text:
	# 	raise Exception( 'Exception occured = '+ r.text )
	r.connection.close()

def get_l5_id_from_name( l4_id, test_name ) :
	global access_code
	current_api_link=base_api_url+"admin/updateAjaxL5?L4_id="+str( l4_id )
	if access_code != "" :
		current_api_link += "&access_code="+access_code
	cookies={ "zarget_visitor_info":'%7B%7D', "eg_user":user_cookie }
	r=requests.get( current_api_link, cookies=cookies )
	r.connection.close()
	json_response=json.loads( r.text )
	for all_l4_exams in json_response:
		if test_name in all_l4_exams:
			return all_l4_exams[0]
	return -1

L5_id_to_sectionName = {}
def get_section_id_from_section_name( l5_id, sectionName ) :
	global access_code
	current_api_link=base_api_url+"admin/updateAjaxL5_Section?L5_id="+str( l5_id )
	if access_code != "" :
		current_api_link +="&access_code="+access_code
	cookies={"eg_user":user_cookie}
	r=requests.get( current_api_link, cookies=cookies )
	r.connection.close()
	json_response=json.loads( r.text )
	for section_data in json_response:
		if sectionName in section_data:
			return section_data[0]

def import_json_with( data_map, import_id ) :
	global files_content, paper_index, grd_L2_name, grd_L3_name, grd_exam_name, L0, L1, L2, L3, L4, defined_test_name, defined_L4_name, base_api_url, user_cookie, url, create_defined_L4_name, squash_five_options_into_four, origin_source, disable_shuffling, Eg_Lang_Supported, adding_internal_content_style
	paper_index=1
	grd_L2_name = "*"
	grd_L3_name = "*"
	grd_exam_name = "*"
	L0 = data_map[ "L0" ]
	L1 = data_map[ "L1" ]
	L2 = data_map[ "L2" ]
	L3 = data_map[ "L3" ]
	L4 = data_map.get("L4")
	L5_name = data_map[ "L5_name" ]
	L4_name = data_map[ "L4_name" ]
	json_val = data_map[ "json_val" ]
	base_api_url = data_map[ "base_api_url" ]
	user_cookie = data_map[ "user_cookie" ]
	merge_five_opt = data_map[ "merge_five_opt" ]
	shuffling_arr = data_map[ "shuffle_on" ]
	lang_import_arr = data_map[ "Test_Langs" ]
	adding_internal_content_style = data_map.get("adding_internal_content_style", False)
	# base_api_url = "http://localhost:8001/"
	# user_cookie = "2|1:0|10:1550470167|7:eg_user|48:MzIyO2Q2NGNjYzRkMmVjYzQ4Mjk4MjlkYTE3NjhlOWVlZDRl|796a95d7a8b08d341abfd678ad3f8615075547d88f8870aa50f032425ba23656"

	# UPDATE import status in processing state   
	update_import_status(1, session_id, user_cookie)

	url=base_api_url+"wl_admin/content/add_question"
	for index in range(0,len( json_val )):
		print( index )
		files_content = [json.dumps(json_val[index])]
		files_content_for_org = json.loads( json_val[index] )
		Eg_Lang_Supported = lang_import_arr[ index ]
		if str( shuffling_arr[index] ) == "1" :
			disable_shuffling = False
		else :
			disable_shuffling = True
		if "origin_source" in files_content_for_org :
			origin_source = files_content_for_org[ "origin_source" ]
		defined_test_name = L5_name[ index ]
		defined_L4_name = L4_name[ index ]
		if merge_five_opt[ index ] == "1" :
			squash_five_options_into_four = True
		else :
			squash_five_options_into_four = False
		create_defined_L4_name = True
		read_json_file_and_submit( 0, 1, base_api_url, import_id, user_cookie )


def update_import_status(import_status, import_id, user_cookie):
	'''
		if import_status = 0  :  pending state
		if import_status = 1  :  processing state
		if import_status = 2  :  success state
		if import_status = 3  :  error state
	'''
	url = '%swl_admin/content/import_from_doc?action=update_import_status' %(base_api_url)
	data = {
				"import_status": import_status,
				"import_id": import_id
			}
	cookies = {
				"eg_user": user_cookie
			}
	response = requests.post( url, headers=HEADERS, data=data , cookies=cookies)


def pluggable_import_init(session_id, user_cookie):
	if not session_id:
		return

	fname = "%s/%s/data_map.json" % (os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH"), session_id)
	with open(fname, 'r', encoding='utf-8') as f:
		data_map = json.loads(f.read())
	return data_map


def pluggable_import_exit(session_id, user_cookie):
	if not session_id:
		return
	shutil.rmtree("%s/%s" % (os.getenv("PLUGGABLE_IMPORT_QUEUE_PATH"), session_id))

def is_test_book_image( image_link ) :
	global origin_source
	return origin_source == "tstb" and "storage.googleapis.com" in image_link

def remove_testbook_watermark( image ):
	print( "▄▄removing watermark" )
	im = BytesIO( image )
	im.seek(0)
	file_bytes = np.asarray(bytearray(im.read()), dtype=np.uint8)
	im = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
	grayscale = rgb_to_gray(im) # converting image to grayscale
	for i in range( 0, im.shape[0] )  :
		for j in range( 0,  im.shape[1] ) :
			if grayscale[i][j] > 216 : # As Watermark of testbook was very light checking and removing light pixels
				im[i][j] = [255, 255, 255] # Replacing the checked pixel with white pixels
			if grayscale[i][j] >= 125 and grayscale[i][j] <= 127 :
				im[i][j] = [195, 182, 0 ]
	print( "▄▄watermark removed" )
	return BytesIO( cv2.imencode( ".png", im )[1] )

def rgb_to_gray(im):
	return cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)

if __name__ == "__main__":
	session_id = sys.argv[1]
	user_cookie = sys.argv[2]
	data_map = pluggable_import_init(session_id , user_cookie)
	data_map[ "user_cookie" ] = user_cookie
	try:
		import_json_with(data_map, session_id)
		# Update import status based on the response
		update_import_status(2, session_id, user_cookie)
	except Exception:
		# log the exception e and the traceback in error_log file
		error_log = "%s\n\n" % traceback.format_exc()
		print_log_file("pluggable_import_error.log", error_log)
		# UPDATE import status in error state when any error will occure due to any reason,   
		update_import_status(3, session_id, user_cookie)
	finally:
		pluggable_import_exit(session_id , user_cookie)


# if __name__ == "__main__" :
# 	# L0="521" #Banking
# 	# L1="59" #Bank/PO Clerical
# 	# L2="60" #IBPS RRB Exams
# 	# L3="15434" #RRB Office Assistant Main (local)
# 	# grd_L2_name="*"
# 	# grd_L3_name="GATE CS 2019 Full Length Test Series"
# 	# grd_exam_name="*"
# 	# paper_index=1
# 	# defined_test_name = "Gate CS Testing $$$"
# 	# create_new_exam = True
# 	# submit_question_english = True
# 	# submit_question_hindi = False
# 	# files = glob.glob( "*/modified-*.json" )
# 	# files.sort( key=natural_keys )
# 	# files_content = []
# 	for current_file in files:
# 		with io.open( current_file, "r", encoding="utf-8" ) as file:
# 			file_content=file.read()
# 			files_content.append( file_content )
# 	url=base_api_url+"wl_admin/content/add_question"
# 	read_json_file_and_submit( 0, 999 )
