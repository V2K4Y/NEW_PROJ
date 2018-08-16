from tornado.web import RequestHandler


class HomePage(RequestHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT
                        eg_exams.exam_name,
                        COALESCE(L1.total, 0) AS total
                    FROM
                        eg_exams
                    LEFT JOIN(
                        SELECT
                            parent_id,
                            SUM(L3.total) AS total
                        FROM
                            eg_exams AS L2
                        INNER JOIN(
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
                            ) AS L5
                        ON
                            L4.ID = L5.section_id
                        GROUP BY
                            L4.exam_id
                        ) AS L3
                    ON
                        L2.ID = L3.exam_id
                    GROUP BY
                        L2.parent_id
                    ) AS L1
                    ON eg_exams.ID = L1.parent_id
                    '''
                L1 = await connection.fetch(q)
        return self.render('homepage.html', L1=L1)
