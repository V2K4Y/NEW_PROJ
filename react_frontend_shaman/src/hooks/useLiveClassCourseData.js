import { useEffect, useRef, useState } from "react";
import { egAPICall } from "../Constant";

const useLiveClassCourseData = ({ app_features_data, l2_id }) => {
    const [live_class_course_cards_data, setLiveClassCourseCardsData] = useState(null);
    const [upcoming_live_class_card_data, setUpcomingLiveClassCardData] = useState(null);
    const last_fetched_app_features_data = useRef(null);

    useEffect(() => {
        // Avoid duplicate call for same 'app_features_data'
        if (last_fetched_app_features_data.current === app_features_data) return;
        last_fetched_app_features_data.current = app_features_data;

        const updateLiveClassCourseDataInState = async () => {
            // Get data of live class courses and update state
            let opt_req_parameters = {
                data: {
                    'action': 'get_live_class_courses_with_l2_id',
                    'l2_id': l2_id
                },
                method: 'POST'
            };
            const url = '/api/v2/android/generic_handler';
            const resp = await egAPICall(url, null, null, opt_req_parameters);
            if (resp.status) {
                setLiveClassCourseCardsData(resp.result.data.live_class_course_details);
                setUpcomingLiveClassCardData(resp.result.data.upcoming_events);
            }
        }

        if (app_features_data?.ft_allow_live_classes) {
            updateLiveClassCourseDataInState();
        }
    }, [app_features_data, l2_id]);

    useEffect(() => {
        if (!l2_id) return;
        // Reset the state when l2_id changes otherwise it will show previous l2 data
        setLiveClassCourseCardsData(null);
        setUpcomingLiveClassCardData(null);
    }, [l2_id]);

    return {
        live_class_course_cards_data,
        upcoming_live_class_card_data
    };
};

export default useLiveClassCourseData;