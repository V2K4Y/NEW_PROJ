import mysql.connector
import json, glob, pickle

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import glob, os, re, sys
import asyncpg
import json
import asyncio
import json, pickle
from hashlib import sha256
from bs4 import BeautifulSoup
from shutil import copyfile, rmtree

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
	'user': getenv('DB_USER'),
	'pass': getenv('DB_PASS'),
	'host': getenv('DB_HOST'),
	'database': getenv('DB_NAME'),
	'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
												  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


MYSQL_CONFIG = {
	'user': 'root',
	'password': '',
	'host': 'localhost',
	'database': 'edugorilla_db_operations'
}
###############################
CNX = mysql.connector.connect(**MYSQL_CONFIG)
###############################

def queryDB(q, data=None):
	cursor = CNX.cursor()
	if data is None:
		cursor.execute(q)
	else:
		cursor.execute(q, data)
	res = cursor.fetchall()
	cursor.close()
	return res


def getFileHash(x):
	if isinstance(x, str):
		fname, ext = os.path.splitext(x)
		fname = sha256((fname+fname[::-1]).encode()).hexdigest()[:32]
		ext = ext.lower()
		return fname+ext
	raise IndexError


def findReplaceUrl(multimedia, stat, x):
	'''
	Cases to fix:
		1. Replace the images where href contains the IP address
	'''
	PREFIX = "/static/media/qdump/"
	def urlSauce(url):
		if isinstance(url, str):
			########################
			# Exceptional case
			if re.search(r"^http://[\d]+\.[\d]+\.[\d]+\.[\d]+", url):
				url = url[url.find('static/uploads'):].replace("%20", " ")
				stat['ip'] += 1
			########################
			if url[:14]  == 'static/uploads':
				parent = os.path.basename(os.path.dirname(url))
				child = os.path.basename(url)
				POSTFIX = "%s/%s" % (getFileHash(parent), getFileHash(child))
				return POSTFIX
		raise IndexError

	if isinstance(x, str):
		soup = BeautifulSoup(x, 'lxml')
		for i in soup.find_all('img'):
			url = i['src']
			# No need to move multimedia, image encoded as base64
			if url[:21] == "data:image/png;base64":
				continue
			n_url = urlSauce(url)
			multimedia[url] = n_url
			x = x.replace(url, PREFIX+n_url)
			stat['img'] += 1
		for i in soup.find_all('a', href=True):
			if i.get('href'):
				url = i['href']
				# No need to move multimedia, image encoded as base64
				if url[:21] == "data:image/png;base64":
					continue
				n_url = urlSauce(url)
				multimedia[url] = n_url
				x = x.replace(url, PREFIX+n_url)
				stat['href'] += 1
		return x
	raise IndexError


def dump_sql():
	####################################
	q = "SELECT section_id FROM eg_tests GROUP BY section_id"
	L4_OI = [i[0] for i in queryDB(q)]
	q = '''
	SELECT 
		L4.parent_id
	FROM
		eg_sections AS L4
	INNER JOIN (
		SELECT
			section_id
		FROM
			eg_tests
		GROUP BY
			section_id
	) AS L5
	ON L5.section_id = L4.ID
	'''
	L3_OI = [i[0] for i in queryDB(q)]
	####################################

	q = '''
		SELECT
			L4.exam_id,
			L2.exam_name,
			SUM(L5.total) AS total
		FROM
			eg_sections AS L4
		INNER JOIN (
			SELECT
				section_id,
				COUNT(*) AS total
			FROM
				eg_tests
			GROUP BY
				section_id
		) AS L5 ON L4.ID = L5.section_id
		INNER JOIN
			eg_exams AS L2
		ON
			L2.ID = L4.exam_id
		GROUP BY
			L4.exam_id
		'''
	res_L2 = queryDB(q)

	# Create the mapping
	TAXONOMY_L2 = dict()
	L5_DATA = dict()
	#########################
	for row_2 in res_L2:
		TAXONOMY_L2[row_2[1]] = {'ID': row_2[0], 'L3': dict()}
		q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=%s AND level=3;"
		res_L3 = queryDB(q, (row_2[0],))
		for row_3 in res_L3:
			if row_3[0] not in L3_OI:
				continue
			TAXONOMY_L2[row_2[1]]['L3'][row_3[1]] = {'ID': row_3[0], 'L4': dict()}
			q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;"
			res_L4 = queryDB(q, (row_3[0],))
			for row_4 in res_L4:
				if row_4[0] not in L4_OI:
					continue
				TAXONOMY_L2[row_2[1]]['L3'][row_3[1]]['L4'][row_4[1]] = {'ID': row_4[0], 'L5': dict()}
				q = "SELECT * FROM eg_tests WHERE section_id=%s;"
				res_L5 = queryDB(q, (row_4[0],))
				TAXONOMY_L2[row_2[1]]['L3'][row_3[1]]['L4'][row_4[1]]['L5'] = [(r[0], r[1]) for r in res_L5]
				# (test_name, qdata, answer, sect_data, duration, section_id)
				for r in res_L5:
					L5_DATA[r[0]] = {
						'test_name': r[1],
						'qdata': r[2],
						'answer': r[3],
						'sect_data': r[4],
						'duration': r[5],
						'section_id': r[6]
						}

	#########################################
	idx_variety = dict()
	multimedia, img_href_stat = dict(), {'img': 0, 'href': 0, 'ip': 0}
	'''
	Changes:
		1. Data cleaning as done in `test_answer_fixes.py`
		2. Fixing the total marks count in column `sect_data`
		3. Fixing the negetaive mark. (convention is marks cannot be negative. while evaluation it will be adjusted)
	'''
	N, curr_idx = len(L5_DATA), 0
	flip_count = 0
	for key, data in L5_DATA.items():
		qdata = json.loads(data['qdata'])
		sect_data = json.loads(data['sect_data'])
		answer = json.loads(data['answer'])

		# key fix
		sec_name_id_mapping = {sec['sec_name']: sec['sec_id'] for sec in qdata['sec_details']}
		new_answer = dict()
		for sec_name, sec_data in answer.items():
			new_answer[sec_name_id_mapping[sec_name]] = sec_data

		# datatype str to int conversion
		for sec_id in new_answer.keys():
			for qid in new_answer[sec_id].keys():
				ans = new_answer[sec_id][qid]
				# Reshaping answer array, as content was in format [3], instead of [0, 0, 0, 1]
				new_answer[sec_id][qid] = [0, 0, 0, 0]
				new_answer[sec_id][qid][int(ans[0][0])] = 1

				# keeping for local analytics
				k2 = str(type(ans[0][0]))
				if k2 in idx_variety:
					idx_variety[k2] += 1
				else:
					idx_variety[k2] = 1
		
		# Updating absolute paths of img in qdata
		for sec in qdata['sec_details']:
			for que in sec['sec_questions']:
				que['q_string'] = findReplaceUrl(multimedia, img_href_stat, que['q_string'])
				que['q_option'] = [findReplaceUrl(multimedia, img_href_stat, i) for i in que['q_option']]

		# Fixing 'total_marks' in sect_data. Right now its fixed in a way so that later when questions are deleted
		# by operations team, we can enable 'Adjust Total marks' through admin tool
		for k1, v1 in sect_data.items():
			sect_data[k1]['q_mark'] = v1['q_count'] * v1['q_mark']

		# Fixing negative mark issue. Marks cannot be negative.
		flipped = False
		for sec in qdata['sec_details']:
			if sec['neg_mark'] < 0:
				sec['neg_mark'] *= -1
				flipped = True
		if flipped:
			flip_count += 1

		# Updating original datasource
		L5_DATA[key]['qdata'] = json.dumps(qdata)
		L5_DATA[key]['answer'] = json.dumps(new_answer)
		L5_DATA[key]['sect_data'] = json.dumps(sect_data)

		if curr_idx % 5 == 0:
			print("Progress (fixing q_data):", round(curr_idx/N*100, 2), end='\r')
		curr_idx += 1
	print("Progress (fixing q_data): 100", ' '*20)
	print("Flip count", flip_count)

	#########################################
	# Create dump directory
	DMP_PATH = '../static/media/qdump'
	if exists(DMP_PATH):
		rmtree(DMP_PATH)
	os.mkdir(DMP_PATH)

	# Copy files
	folder_cache = set()
	MN, curr_idx = len(multimedia), 0
	for url, n_url in multimedia.items():
		# The url was kept as it is so that it can be successfully replaced by string match.
		# Now to just obtain the right absolute path, we are using the same filter that was used in urlReplace()
		if re.search(r"^http://[\d]+\.[\d]+\.[\d]+\.[\d]+", url):
			url = url[url.find('static/uploads'):].replace("%20", " ")
		path_orig = "D:/App/shaman" + "/" + url
		path_new = DMP_PATH + "/" + n_url
		parent = dirname(path_new)
		if parent not in folder_cache:
			if not exists(parent):
				os.mkdir(parent)
			folder_cache.add(parent)
		copyfile(path_orig, path_new)
		if curr_idx % 50 == 0:
			print("Progress (copying files):", round(curr_idx/MN*100, 2), end='\r')
		curr_idx += 1
	print("Progress (copying files): 100", ' '*20)

	# Displaying the img & href analytics
	print(json.dumps(img_href_stat, indent=4))
	#########################################

	# Displaying local answer distortion analytics
	print(json.dumps(idx_variety, indent=4))

	# Renaming the L2 & L3
	'''
	Renaming the mapping in taxonomoy
	Renames:
		1.
			Original:
				L1: 'Civil Services'
				L2: 'UPSC'
				L3: 'General Studies'
			Final:
				L1: 'Civil Services (Prelims)'
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
		
		2.
			Original:
				L1: 'Civil Services'
				L2: 'UPSC'
				L3: 'CSAT'
			Final:
				L1: 'Civil Services (Prelims)'
				L2: 'Topic-wise (Paper II)'
				L3: 'CSAT'

	4 L2's have been modified (no new created)
		> 'JEE (Main / Advanced)'
		> 'NEET'
		> 'UPSC' (local)
		> 'Mock Test'
	'''
	print(TAXONOMY_L2.keys())
	x = TAXONOMY_L2.pop('UPSC')
	TAXONOMY_L2['Topic-wise (Paper I)'] = {'ID': None, 'L3': {'General Studies': x['L3']['General Studies']}}
	TAXONOMY_L2['Topic-wise (Paper II)'] = {'ID': None, 'L3': {'CSAT': x['L3']['CSAT']}}
	print(TAXONOMY_L2.keys())

	# Phase 2 movements
	#	1. For 'Topic-wise (Paper I)'
	#	2. For 'Topic-wise (Paper II)'
	'''
	Contet movement after the content team fucked up things.
		1.
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'History'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'
			Final (moved to new L4 - Mock Tests):
				L2: 'Topic-wise (Paper I)'
				L3: 'Ancient and Medie...'
				L4: 'Mock Tests'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'

		2.
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'Geography'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'
			Final (moved to new L4 - Mock Tests):
				L2: 'Topic-wise (Paper I)'
				L3: 'World Geography'
				L4: 'Mock Tests'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'

		3. 
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'Economics'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'
			Final (moved to new L4 - Mock Tests):
				L2: 'Topic-wise (Paper I)'
				L3: 'Economy'
				L4: 'Mock Tests'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'

		4. 
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'Science and Technology'
				L5: 'Mock Test 1'
					'Mock Test 2'
			Final (moved to new L4 - Mock Tests):
				L2: 'Topic-wise (Paper I)'
				L3: 'Science and Techn...'
				L4: 'Mock Tests'
				L5: 'Mock Test 1, Mock Test 2'

		5. 
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'General Science'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'
			Final (moved to new L3 - General Science):
				L2: 'Topic-wise (Paper I)'
				L3: 'General Science'
				L4: 'Mock Tests,
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'

		6. 
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'India Polity & Governance'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'
			Final (moved to new L4 - Mock Tests):
				L2: 'Topic-wise (Paper I)'
				L3: 'Indian Polity'
				L4: 'Mock Tests,
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3, Mock Test 4, Mock Test 5'

		7. 
			Original:
				L2: 'Topic-wise (Paper I)'
				L3: 'General Studies'
				L4: 'General Awareness'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3'
			Final (moved to new L3 - General Awareness):
				L2: 'Topic-wise (Paper I)'
				L3: 'General Awareness'
				L4: 'Mock Tests'
				L5: 'Mock Test 1, Mock Test 2, Mock Test 3'
	'''

	#######################
	# For 'Topic-wise (Paper I)'
	L4_L3_maps = [
		#############
		# Existing L3's
		('History', 'Ancient and Medie...'),
		('Geography', 'World Geography'),
		('Economics', 'Economy'),
		('Science and Technology', 'Science and Techn...'),
		('India Polity & Governance', 'Indian Polity'),
		##############
		# Newly created L3's
		('General Science', 'General Science'),
		('General Awareness', 'General Awareness')
	]
	for token in L4_L3_maps:
		L4_name = token[0]
		new_L3 = token[1]
		L5 = TAXONOMY_L2['Topic-wise (Paper I)']['L3']['General Studies']['L4'].pop(L4_name)

		# Creating if no L3 key is existent
		if new_L3 not in TAXONOMY_L2['Topic-wise (Paper I)']['L3']:
			print('Created new L3:', new_L3)
			TAXONOMY_L2['Topic-wise (Paper I)']['L3'][new_L3] = {'ID': None, 'L4': dict()}

		# No L4 key with name 'Mock Tests' should exist in the L3
		if 'Mock Tests' in TAXONOMY_L2['Topic-wise (Paper I)']['L3'][new_L3]['L4']:
			print('ERROR (Duplicates)')
			sys.exit()

		TAXONOMY_L2['Topic-wise (Paper I)']['L3'][new_L3]['L4']['Mock Tests'] = L5

	# Now check to see if all the L4 are emptied from 'General Studies'
	if TAXONOMY_L2['Topic-wise (Paper I)']['L3']['General Studies']['L4']:
		print('ERROR (Duplicates)')
		sys.exit()

	#######################
	# For 'Topic-wise (Paper II)'
	L4_L3_maps = [
		#############
		# Existing L3's
		('Reasoning Ability', 'Reasoning Aptitude'),
		('English Language', 'Verbal Aptitude'),
		('Quantitative Aptitude', 'Quantitative Apti...')
		##############
	]
	for token in L4_L3_maps:
		L4_name = token[0]
		new_L3 = token[1]
		L5 = TAXONOMY_L2['Topic-wise (Paper II)']['L3']['CSAT']['L4'].pop(L4_name)

		# Creating if no L3 key is existent
		if new_L3 not in TAXONOMY_L2['Topic-wise (Paper I)']['L3']:
			print('Created new L3:', new_L3)
			TAXONOMY_L2['Topic-wise (Paper II)']['L3'][new_L3] = {'ID': None, 'L4': dict()}

		# No L4 key with name 'Mock Tests' should exist in the L3
		if 'Mock Tests' in TAXONOMY_L2['Topic-wise (Paper II)']['L3'][new_L3]['L4']:
			print('ERROR (Duplicates)')
			sys.exit()

		TAXONOMY_L2['Topic-wise (Paper II)']['L3'][new_L3]['L4']['Mock Tests'] = L5

	# Now check to see if all the L4 are emptied from 'CSAT'
	if TAXONOMY_L2['Topic-wise (Paper II)']['L3']['CSAT']['L4']:
		print('ERROR (Duplicates)')
		sys.exit()
	
	# Pop out the empty 'General Studies', and 'CSAT
	TAXONOMY_L2['Topic-wise (Paper I)']['L3'].pop('General Studies')
	TAXONOMY_L2['Topic-wise (Paper II)']['L3'].pop('CSAT')

	if 0:
		# Visualize the mapping
		for L2_name, L2_data in TAXONOMY_L2.items():
			print("({1}) {0}".format(L2_name, L2_data['ID']))
			for L3_name, L3_data in L2_data['L3'].items():
				print("\t>> ({1}) {0}".format(L3_name, L3_data['ID']))
				for L4_name, L4_data in L3_data['L4'].items():
					print("\t\t>> ({1}) {0}".format(L4_name, L4_data['ID']))
					for L5 in L4_data['L5']:
						print('\t\t\t>>', L5)
	print("Total L5's:", N)

	with open('content_team_data.dat', 'wb') as f:
		pickle.dump((TAXONOMY_L2, L5_DATA), f)


async def export_into_pgsql():
	pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

	with open('content_team_data.dat', 'rb') as f:
		TAXONOMY_L2, L5_DATA = pickle.load(f)

	async with pool.acquire() as connection:
		async with connection.transaction():
			for L2_name, L2 in TAXONOMY_L2.items():
				q = "SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=2;"
				PL2_ids = await connection.fetch(q, L2_name)

				# again check L2 uniqueness
				if len(PL2_ids) > 1:
					print('ERROR (Duplicates)')
					sys.exit()

				PL2_id = PL2_ids[0]['id']
				# first check if the L3 exists. Otherwise we create it.
				for L3_name, L3 in L2['L3'].items():
					q = "SELECT ID FROM eg_sections WHERE section_name=$1 AND exam_id=$2 AND level=3;"
					##################
					# Uniqueness check
					if len(await connection.fetch(q, L3_name, PL2_id)) > 1:
						print('ERROR (Duplicates)')
						sys.exit()
					##################
					PL3_id = await connection.fetchval(q, L3_name, PL2_id)
					if PL3_id is None:
						q = "INSERT INTO eg_sections (section_name, exam_id, level) VALUES ($1, $2, 3) RETURNING ID;"
						PL3_id = await connection.fetchval(q, L3_name, PL2_id)
						print(' >> L3 Created: {0} ({1})'.format(L3_name, PL3_id))
					else:
						print(' >> L3 Updated: {0} ({1})'.format(L3_name, PL3_id))
					for L4_name, L4 in L3['L4'].items():
						# first check if the L4 exists. Otherwise we create it.
						q = "SELECT ID FROM eg_sections WHERE section_name=$1 AND parent_id=$2 AND exam_id=$3 AND level=4;"
						##################
						# Uniqueness check
						if len(await connection.fetch(q, L4_name, PL3_id, PL2_id)) > 1:
							print('ERROR (Duplicates)')
							sys.exit()
						##################
						PL4_id = await connection.fetchval(q, L4_name, PL3_id, PL2_id)
						if PL4_id is None:
							q = "INSERT INTO eg_sections (section_name, parent_id, exam_id, level) VALUES ($1, $2, $3, 4) RETURNING ID;"
							PL4_id = await connection.fetchval(q, L4_name, PL3_id, PL2_id)
							print(' >> L4 Created: {0} ({1})'.format(L4_name, PL4_id))
						else:
							print(' >> L4 Updated: {0} ({1})'.format(L4_name, PL4_id))
						for L5_id, L5_name in L4['L5']:
							data = L5_DATA[L5_id]
							# Update eg_tests
							q = "INSERT INTO eg_tests (test_name, qdata, answer, sect_data, duration, section_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING ID;"
							PL5_id = await connection.fetchval(q, data['test_name'], data['qdata'], data['answer'], data['sect_data'], data['duration'], PL4_id)
							print(' >> L5 Created: {0} ({1})'.format(L5_name, PL5_id))
							# Update eg_testmeta
							q = "INSERT INTO eg_test_meta (ID, origin_source) VALUES ($1, 2);"
							await connection.execute(q, PL5_id)

if __name__ == '__main__':
	if 1:
		dump_sql()
	else:
		loop = asyncio.get_event_loop()
		loop.run_until_complete(export_into_pgsql())