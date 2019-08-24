from .base import BaseHandler


class CheckIfExamPrestigioius(BaseHandler):
    '''
    This handler is just meant to make an android app aware whether it belongs to Prestigious category.
    Currently this feature is used to prevent showing non-prestigious offers getting displayed in prestigious apps.
    The way Android decides to show offer is based on 2 logic as we have a single API handler for offers used across all platforms:

        1. Decide whether the package belongs to prestigious
            This is done based on the static JSON file: statis/json/prestigious_exam_package_ids.json
            Prestigious packages are very less.

        2. Decide whether app itself is prestigious
            As we can't store so many exam ids in JSON file statically, its resolved using the handler below.

    This handler expects below arguments in POST body:
        • level
            The level of the "exam_id"
        • exam_id
            The primary key for the exam / section

    Also even though we might check in "eg_sections" table we have kept the query argument as "exam_id" so as
    to keep naming convention simple for Android Team.

    Note: There can be an argument whether we could have made the offer handler versatile to deal with all situation.
          And the only thing that prevented me from doing so was to keep the offer handler as light as possible,
          because its directly called on "homepage of Website" and "first landing Activity of Android.
    '''
    async def post(self):
        level = self.get_body_argument('level', None)
        exam_id = self.get_body_argument('exam_id', None)
        if level is None or exam_id is None:
            return self.write_api_response("", False, "Incomplete POST body")
        if level not in ["2", "3"] or not exam_id.isdigit():
            return self.write_api_response("", False, "Invalid POST body values")

        exam_id = int(exam_id)
        # Get the L0 id and check if it is prestigious
        l0_id = None
        async with self.settings['pool'].acquire() as connection:
            if level == "2":
                q = '''
                    SELECT L0.ID
                    FROM eg_exams AS L2
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L2.level=2 AND L2.ID = $1
                    '''
                l0_id = await connection.fetchval(q, exam_id)

            if level == "3":
                q = '''
                    SELECT L0.ID
                    FROM eg_sections AS L3
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L3.level=3 AND L3.ID = $1
                    '''
                l0_id = await connection.fetchval(q, exam_id)

        if not l0_id:
            # Return invalid respose if no ID matches with the level description
            return self.write_api_response("", False, "No 'exam_id' present at this 'level'")
        else:
            if l0_id in self.settings['prestigious_exam_l0_ids']:
                # Return true response for prestigious
                return self.write_api_response(True)
            else:
                # Return false response as its not in prestigious
                return self.write_api_response(False)