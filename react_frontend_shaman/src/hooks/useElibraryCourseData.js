import { useCallback, useEffect, useRef, useState } from "react";
import { egAPICall, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL } from "../Constant";

const useElibraryCourseData = ({ app_features_data, l2_id }) => {
    const [elibrary_courses_data, setElibraryCoursesData] = useState(null);
    const [elibrary_course_api_response, setElibraryCourseApiResponse] = useState(null);
    const [trigger_post_update, setTriggerPostUpdate] = useState(false);

    const post_update_ref = useRef({ callback: null });

    const updateELibraryCourseDataInState = useCallback(async (elib_course_id, callback = null) => {
        // API call for e-library course details
        const url = `/api/v2/cart/exam_package/0?ebco_id=${elib_course_id}`;
        const resp = await egAPICall(url, null, null, null, null, true, true, 1);
        if (resp.status) {
            setElibraryCourseApiResponse(resp.result.data);
            post_update_ref.current.callback = callback;
            // Setting state to trigger other functionalities i.e execution of callback and removal of query parameter
            setTriggerPostUpdate(true);
        }
    }, []);

    const updateElibraryCourses = useCallback(async () => {
        // To avoid api call if state is already updated
        if (elibrary_courses_data !== null && elibrary_courses_data.length > 0) {
            return;
        }
        let opt_req_parameters = {
            data: {
                'action': 'get_ebook_courses_with_l2_id',
                'l2_id': l2_id
            },
            method: 'POST'
        }
        // APi call for elibrary courses data
        const url = '/api/v2/android/generic_handler';
        const resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            const course_data = resp.result.data;
            setElibraryCoursesData(course_data);
            if (course_data.length === 1) {
                // If only one course is available then will open the List Screen directly
                updateELibraryCourseDataInState(course_data[0][0]);
            }
        }
    }, [elibrary_courses_data, l2_id, updateELibraryCourseDataInState]);

    useEffect(() => {
        if (trigger_post_update) {
            setTriggerPostUpdate(false);

            if (post_update_ref.current.callback) {
                post_update_ref.current.callback();
                post_update_ref.current.callback = null;
            }

            // If we don't check for the parameter name in the URL, it could unintentionally remove any existing parameter. 
            // As only one query parameter will be present at a time among different courses (video, e-library, live class), we ensure that the specific parameter exists before removing it.
            // Remove query parameter if url only contains course id,  as ebook id is needed on the list screen to open pdf
            if (getParamValueOrPathNameFromMwebURL('ebco_id') && getParamValueOrPathNameFromMwebURL('ebook_id') === null) {
                // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                removeAllQueryParameterFromURL();
            }
        }

    }, [trigger_post_update])

    useEffect(() => {
        if (app_features_data?.ft_allow_e_library) {
            // API call for e-library data
            updateElibraryCourses();
        }
    }, [app_features_data, updateElibraryCourses]);

    useEffect(() => {
        if (!l2_id) return;
        // Reset the state when l2_id changes otherwise it will show previous l2 data
        setElibraryCoursesData(null);
        setElibraryCourseApiResponse(null);
    }, [l2_id]);

    return {
        elibrary_courses_data,
        elibrary_course_api_response,
        updateELibraryCourseDataInState
    };
};

export default useElibraryCourseData;