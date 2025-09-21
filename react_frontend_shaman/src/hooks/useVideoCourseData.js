import { useCallback, useEffect, useRef, useState } from "react";
import { egAPICall, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL } from "../Constant";

const useVideoCourseData = ({ app_features_data, l2_id }) => {
    const [video_courses_data, setVideoCoursesData] = useState(null);
    const [video_course_api_response, setVideoCourseApiResponse] = useState(null);
    const [trigger_post_update, setTriggerPostUpdate] = useState(false);

    const post_update_ref = useRef({ callback: null });

    const updateVideoCourseDataInState = useCallback(async (video_course_id = null, callback = null) => {
        // API call for video list based on video course id.
        const selected_id = video_course_id ?? app_features_data.video_course_ids[0];
        const url = `/api/v3/cart/exam_package/0?vdco_id=${selected_id}`;
        const resp = await egAPICall(url, null, null, null, null, true, true, 1);

        if (resp.status) {
            setVideoCourseApiResponse(resp.result.data);
            setVideoCoursesData(prev =>
                video_course_id !== null
                    ? prev
                    : [[...resp.result.data.video_course_details]]
            );

            post_update_ref.current.callback = callback;
            // Setting state to trigger other functionalities i.e execution of callback and removal of query parameter
            setTriggerPostUpdate(true);
        }
    }, [app_features_data]); 

    const updateVideoCourses = useCallback(async (video_course_ids_array) => {
        // API call for multiple video courses.
        const url = "/api/v2/android/generic_handler";
        const opt_req_parameters = {
            data: {
                action: "get_video_course_details_for_multi_course_dashboard_ui",
                course_ids: JSON.stringify(video_course_ids_array)
            },
            method: "POST"
        };

        const resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            setVideoCoursesData(resp.result.data);
        }
    }, []);

    useEffect(() => {
        // To call callback function passed in updateVideoCourseDataInState and remove any query parameter is present in URL.
        if (trigger_post_update) {
            setTriggerPostUpdate(false);

            if (post_update_ref.current.callback) {
                post_update_ref.current.callback();
                post_update_ref.current.callback = null;
            }

            if (getParamValueOrPathNameFromMwebURL("vdco_id") && getParamValueOrPathNameFromMwebURL("video_id") === null) {
                removeAllQueryParameterFromURL();
            }
        }
    }, [trigger_post_update]);

    useEffect(() => { 
        if (app_features_data?.video_course_ids?.length > 0) {
            if (app_features_data.video_course_ids.length > 1) {
                updateVideoCourses(app_features_data.video_course_ids);
            } else {
                if (app_features_data.video_course_id !== null) {
                    updateVideoCourseDataInState();
                }
            }
        }
    }, [app_features_data, updateVideoCourses, updateVideoCourseDataInState]);

    useEffect(() => {
        if (!l2_id) return;
        // Reset the state when l2_id changes otherwise it will show previous l2 data
        setVideoCoursesData(null);
        setVideoCourseApiResponse(null); 
    }, [l2_id]);

    return {
        video_courses_data,
        video_course_api_response,
        updateVideoCourseDataInState
    };
};

export default useVideoCourseData;