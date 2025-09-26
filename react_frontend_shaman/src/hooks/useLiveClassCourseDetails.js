import { useCallback, useEffect, useRef, useState } from "react";
import $ from 'jquery';
import { egAPICall, getDownloadedData, isAppUpdatedToLatestVersion } from "../Constant";

const useLiveClassCourseDetails = ({course_data}) => {
    const [live_class_purchased_course_details, setLiveClassPurchasedCourseDetails] = useState(null);
    const [live_class_selected_course_data, setLiveClassSelectedCourseData] = useState([]);
    const [live_class_unpurchased_course_details, setLiveClassUnpurchasedCourseDetails] = useState([]);
    const [show_expand_collapse_arrow, setShowExpandCollapseArrow] = useState(false);
    const [is_text_expanded, setIsTextExpanded] = useState(false);
    const [downloaded_videos_data, setDownloadedVideosData] = useState([]);

    const ref_course_data = useRef(null);
    const description_collapsed_height = useRef("3rem");
    const description_max_height = useRef(description_collapsed_height.current);
    const ref_course_description = useRef(null);

    const postLoadCallback = (course_data_not_cached = false) => {
        // When cousre data is not coming from cache, we need to reset the existing states of the component and do fresh calculations.
        if (course_data_not_cached) {
            description_max_height.current = $(ref_course_description.current).height();
            setShowExpandCollapseArrow(false);
        }
        // To set the height of description and show expand/collapse button accordingly
        if (description_max_height.current > 48) {
            $(ref_course_description.current).css("height", description_collapsed_height.current);
            setIsTextExpanded(false);
            setShowExpandCollapseArrow(true);
        }
    }

    const expandCollapseDescriptionText = () => {
        // To expand and collapse the description text and adding animation to it
        setIsTextExpanded(prev => {
            const new_state = !prev;

            if (new_state) $(ref_course_description.current).animate({ height: description_max_height.current }, 500);
            else $(ref_course_description.current).animate({ height: description_collapsed_height.current }, 500);

            return new_state;
        })
    }

    const updateUnPurchasedData = useCallback(async () => {
        // API call for unpurchased course
        let url = `/api/v2/cart/exam_package/0?lcco_id=${ref_course_data.current[0]}`;
        let resp = await egAPICall(url, null, null, {}, null, true, true, 1);
        setLiveClassUnpurchasedCourseDetails(resp.result.data.live_class_course_details)
    }, [])

    const updateDownloadedData = useCallback(() => {
        // Get the downloaded data.
        getDownloadedData('live_class_recording_ds', ref_course_data.current[0], (downloaded_videos_data) => {
            setDownloadedVideosData(downloaded_videos_data);
        })
    }, [])

    useEffect(() => {
        const updatePurchasedData = async () => {
            // API call for the purchased course
            let opt_req_parameters = {
                data: {
                    'action': 'get_scheduled_classes_in_course',
                    'course_id': ref_course_data.current[0]
                },
                method: 'POST'
            };
            let url = '/api/v2/android/generic_handler';
            let resp = await egAPICall(url, null, null, opt_req_parameters, null, true, true, 1);
            setLiveClassPurchasedCourseDetails(resp.result.data);
        }

        const load = async () => {
            // Set selected course data
            setLiveClassSelectedCourseData(course_data)
            ref_course_data.current = course_data;
            if (isAppUpdatedToLatestVersion(5.7)) {
                // Get the downloaded data.
                updateDownloadedData();
            }
            if (course_data[10]) {
                await updatePurchasedData();
            } else {
                await updateUnPurchasedData();
            }
        }

        load();
    }, [updateUnPurchasedData, course_data, updateDownloadedData]);

    useEffect(() => {
        if (live_class_unpurchased_course_details.length) postLoadCallback(true);
    }, [live_class_unpurchased_course_details])

    useEffect(() => {
        if (live_class_purchased_course_details !== null) postLoadCallback(true);
    }, [live_class_purchased_course_details])

    return {
        live_class_purchased_course_details,
        live_class_selected_course_data,
        live_class_unpurchased_course_details,
        is_text_expanded,
        show_expand_collapse_arrow,
        downloaded_videos_data,
        ref_course_description,
        ref_course_data,
        updateUnPurchasedData,
        expandCollapseDescriptionText,
        updateDownloadedData
    }
}

export default useLiveClassCourseDetails;