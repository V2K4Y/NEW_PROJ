from tornado.web import RequestHandler


class HomePage(RequestHandler):
    async def get(self):
        return self.render('homepage.html')

####################
# Searching by 
'''
SELECT 
  exam_name, 
  L3.exam_id, 
  L3.total 
FROM 
  eg_exams 
  INNER JOIN (
    SELECT 
      L4.exam_id, 
      SUM(L5.total) AS total 
    FROM 
      eg_sections AS L4 
      INNER JOIN(
        SELECT 
          section_id, 
          COUNT(*) AS total 
        FROM 
          eg_tests 
        GROUP BY 
          section_id
      ) AS L5 ON L4.ID = L5.section_id 
    WHERE 
      L4.exam_id IN (
        579, 580, 581, 582, 583, 584, 585, 586, 
        587, 588, 589
      ) 
    GROUP BY 
      L4.exam_id
  ) AS L3 ON eg_exams.ID = L3.exam_id
'''
