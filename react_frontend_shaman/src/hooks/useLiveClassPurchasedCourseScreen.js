import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const useLiveClassPurchasedCourseScreen = (props) => {
    const { t, i18n } = useTranslation();
    const [active_live_class_data, setActiveLiveClassData] = useState([]);
    const [inactive_live_class_data, setInactiveLiveClassData] = useState([]);
    const [is_active_live_class_tab, setIsActiveLiveClassTab] = useState(null);
    const [subject_wise_sorting, setSubjectWiseSorting] = useState(true);
    const [search_filter_data, setSearchFilterData] = useState({});

    const is_component_mounted = useRef(false);
    const ref_is_active_for_search = useRef(false);

    const { live_class_purchased_course_details, playVideo, downloadRecordedVideo, downloaded_videos_data, course_data, updateDownloadedData, getZoomSDKCredentials } = props;

    const updateSearchFilterData = (data, is_active) => {
        if (is_active) {
            setSearchFilterData(prev => ({
                ...prev,
                'active': data,
            }));
        } else {
            setSearchFilterData(prev => ({
                ...prev,
                'inactive': data,
            }));
        }
    }

    const toggleLiveClassScreen = useCallback((is_active_live_class_screen, data) => {
        // Set the active tab and Update search_filter_data when switching tabs between upcoming and past classes.
        setIsActiveLiveClassTab(is_active_live_class_screen)
        updateSearchFilterData(data, is_active_live_class_screen);
    }, [])

    const preparePurchasedCourseSubjectsData = useCallback((group_by_subject = true) => {
        let subject_details = Object.entries(JSON.parse(live_class_purchased_course_details.course_description).subjects);
        let live_class_data = live_class_purchased_course_details.scheduled_classes_in_course;

        const filterActiveInactiveData = (data, is_active) => {
            // Filter live class data based on its active/inactive status
            let filter_data = [];
            if (group_by_subject) {
                filter_data = data.map(item => {
                    return [item[0], item[1], item[2].filter(innerArray => innerArray[9] === is_active)];
                });
            } else {
                filter_data = data.filter(data => data[9] === is_active);
            }
            // Update search_filter_data based on subject-wise toggle (with or without subject grouping).
            updateSearchFilterData(filter_data, is_active)
            return filter_data;
        }

        if (subject_details.length > 0) {
            // Here we are appending subject data into scheduled classes based on subject id
            for (let i = 0; i < live_class_data.length; i++) {
                for (let j = 0; j < subject_details.length; j++) {
                    if (live_class_data[i][1] === subject_details[j][0]) {
                        live_class_data[i].push(subject_details[j][1]);
                    }
                }
            }
            // Mapping subjects data using subject id if subject available
            if (group_by_subject) {
                let sub_data_indexes_to_remove = [];
                // Mapping subjects data using subject id
                subject_details.forEach((data, index) => {
                    const subject_data = live_class_data.filter((sub_data) => sub_data[1] === data[0]);
                    if (subject_data.length > 0) {
                        // Appending scheduled classes into subject details data
                        data.push(subject_data);
                    } else {
                        // Stores the subject index which don't have any lectures in it
                        sub_data_indexes_to_remove.push(index);
                    }
                });
                sub_data_indexes_to_remove.reverse().forEach(data => {
                    // Removes subject without lectures
                    subject_details.splice(data, 1);
                });
            }
        } else {
            // Appending 'undefined' if subject not available for consistency of final prepared DS. 
            // Additionally equality check with 'undefined' will later be used to make decisions as well.
            for (let i = 0; i < live_class_data.length; i++) {
                live_class_data[i].push(undefined);
            }
        }

        const base_data = group_by_subject ? subject_details : live_class_data;
        const active = filterActiveInactiveData(base_data, true);
        const inactive = filterActiveInactiveData(base_data, false);

        setActiveLiveClassData(active);
        setInactiveLiveClassData(inactive);

        if (!is_component_mounted.current) {
            if (active.length) {
                // By default we set it's value as true because when not grouped by subject, if 'active' has data, then that is ofactive live classes only.
                let active_live_class_available = true
                if (group_by_subject) {
                    // If grouped by subject enabled, then we will check whenther any active data is present or not
                    active_live_class_available = active.some(item => Array.isArray(item[2]) && item[2].length);
                }
                if (active_live_class_available) toggleLiveClassScreen(true, active);
            } else {
                toggleLiveClassScreen(false, inactive);
            }
            is_component_mounted.current = true;
        }
    }, [toggleLiveClassScreen, live_class_purchased_course_details.course_description, live_class_purchased_course_details.scheduled_classes_in_course])

    const toggleSubjectAndDateWiseData = () => {
        preparePurchasedCourseSubjectsData(!subject_wise_sorting);
        setSubjectWiseSorting(prev => !prev);
    }

    const checkLiveClassScheduleAvailability = () => {
        // To check if there is any class present in the course
        if (subject_wise_sorting) {
            const active_classes = active_live_class_data.filter(data => data[2].length > 0);
            const inactive_classes = inactive_live_class_data.filter(data => data[2].length > 0);
            return (active_classes.length > 0 && is_active_live_class_tab) || (inactive_classes.length > 0 && !is_active_live_class_tab);
        } else {
            return (active_live_class_data.length > 0 && is_active_live_class_tab) || (inactive_live_class_data.length > 0 && !is_active_live_class_tab)
        }
    }

    const getCommonProps = (data, for_active_class = false) => {
        // It returns the props that need to send to the component
        const common = {
            translate: t,
            app_language: i18n.language,
            live_class_data: data,
        };

        if (for_active_class) {
            return {
                ...common,
                getZoomSDKCredentials
            };
        }

        return {
            ...common,
            playVideo,
            downloadRecordedVideo,
            downloaded_videos_data,
            course_data,
            updateDownloadedData
        };
    }

    const updateFilterData = useCallback((data) => {
        updateSearchFilterData(data, ref_is_active_for_search.current);
    }, [])

    const getSearchProps = (state_data_key) => {
        // It return the props for Search component based on active and inactive state key.
        const state_data = state_data_key === "active_live_class_data"
            ? active_live_class_data
            : inactive_live_class_data;
        ref_is_active_for_search.current = state_data_key === "active_live_class_data";
        return {
            data_to_be_filtered: state_data,
            setFilteredData: updateFilterData,
            is_folder_screen: false,
            index_to_be_filtered_on: 2,
            grouped_by_subject: subject_wise_sorting,
            live_class_active_tab: is_active_live_class_tab,
            search_placeholder: subject_wise_sorting ? t('courses.search_placeholder.subject') : t('courses.search_placeholder.class')
        };
    };

    const showSearch = (state_data_key) => {
        // Check whether and live class is present or not.
        const live_class_data = state_data_key === "active_live_class_data"
            ? active_live_class_data
            : inactive_live_class_data
        if (subject_wise_sorting) {
            // In case of subject grouping, live class data present on the 2nd index of array, therefore filterign the data and checking the length
            const filtered_data = live_class_data.filter(data => data[2].length > 0);
            return filtered_data.length > 1;
        }
        return live_class_data.length > 1;
    }

    useEffect(() => {
        const subject_details = Object.entries(JSON.parse(live_class_purchased_course_details.course_description).subjects);
        const has_subjects = subject_details.length > 0;

        // Disable subject-wise sorting if no subjects exist
        if (!has_subjects && subject_wise_sorting) {
            setSubjectWiseSorting(false);
        }
        preparePurchasedCourseSubjectsData(has_subjects);
    }, [preparePurchasedCourseSubjectsData, live_class_purchased_course_details, subject_wise_sorting]);

    return {
        active_live_class_data,
        inactive_live_class_data,
        is_active_live_class_tab,
        subject_wise_sorting,
        search_filter_data,
        toggleLiveClassScreen,
        toggleSubjectAndDateWiseData,
        checkLiveClassScheduleAvailability,
        getCommonProps,
        getSearchProps,
        showSearch
    }
}

export default useLiveClassPurchasedCourseScreen;