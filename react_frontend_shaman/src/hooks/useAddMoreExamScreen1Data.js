import { useCallback, useEffect, useRef, useState } from "react";
import { egAPICall, getCourseOrExamKeyword } from "../Constant";
import $ from 'jquery';
import { useTranslation } from "react-i18next";

export const useAddMoreExamScreen1Data = ({ toggleL2Modal, toggleCoiModal, hideAddMoreExams, user_data, resetMwebPageState }) => {

    const {t} = useTranslation();
    const [all_exams_data, setAllExamData] = useState([]);
    const [popular_exams_data, setPopularExamsData] = useState([]);
    const [show_search_component, setShowSearchComponent] = useState(false);
    const last_selected_popular_card_index = useRef(null);



    const togglePopularAllExamTab = useCallback((is_popular_exam_tab) => {
        if (is_popular_exam_tab) {
            $('.show_all_exam_category').css('display', 'none');        // Hide the tab for all exams
            $('.show_popular_exams').css('display', 'block');           // Show the tab for popular exams
            $('.all_exam_category_button').css('display', 'none');      // Hide the bottom button relevant to all exam tab
            // Update the text of bottom button and make it visible. Text needs to be set as it changes with selection.
            $('#select_exam').text(`${t('courses.add_more_exams.select_button.select')} ${t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}`).css({ "background-color": "#fff", "color": "black", "border": "1px solid black", "display": "block" });
            // Add decoration on selected tab and remove from unselected
            $('.show_popular_exams_heading').addClass('heading_active');
            $('.show_all_exam_category_heading').removeClass('heading_active');
            // Remove all the card-ticks to reset the state
            $('.card_tick').css('opacity', '0');
        } else {
            $('.show_all_exam_category').css('display', 'block');       // Show the tab for all exams
            $('.show_popular_exams').css('display', 'none');            // Hide the tab for popular exams
            $('.all_exam_category_button').css('display', 'flex');     // Show the bottom button relevant to all exam tab
            $('#select_exam').css('display', 'none');                   // Hide the button for popular exams
            // Add decoration on selected tab and remove from unselected
            $('.show_all_exam_category_heading').addClass('heading_active');
            $('.show_popular_exams_heading').removeClass('heading_active');
        }
    }, [t])

    const toggleL2PopularExams = (card_idx) => {
        // Undo previous card selection
        if (last_selected_popular_card_index.current !== null) {
            $(`#card_${last_selected_popular_card_index.current}`).css('transform', 'scale(1)');
            $(`#card_tick_${last_selected_popular_card_index.current}`).css('opacity', '0');
        }
        // Update current card
        $(`#card_${card_idx}`).css('transform', 'scale(1.05)');
        $(`#card_tick_${card_idx}`).css('opacity', '1');
        $('#select_exam').text($(`#choose_popular_cards_exam_name${card_idx}`).text()).prepend(`${t('courses.add_more_exams.select_button.after_selection')} `).css({ "background-color": "rgb(228, 29, 29)", "color": "white", "border": "none", "font-weight": "600" })
        // Update variable state
        last_selected_popular_card_index.current = card_idx;
    };
   
    const openL2PageCommonScreen1Screen2 = (l2_id, l2_name) => {
        if (user_data.email !== null) {
            // Update user's COI by sending the selection data to server only if user is logged in
            let opt_req_parameters = {
                data: JSON.stringify({ 'coi': l2_id }),
                method: 'POST'
            }
            let url = '/api/v2/get_update_coi?action=append_coi';
            egAPICall(url, null, null, opt_req_parameters);
        }
        if (resetMwebPageState) resetMwebPageState();
        // Open L2 page by passing the selected data, close the current modal and also close the COI modal if it was opened.
        // Normally COI modal will not be opened for cases, when app is opened for the first time, which is why we conditionally check as well.
        toggleL2Modal(l2_id, l2_name, resetMwebPageState !== undefined ? false : true);
        if (hideAddMoreExams) hideAddMoreExams();
        if (toggleCoiModal) {
            toggleCoiModal();
        }
    }

    const openL2Page =() => {
        // Get selected L2 name and ID
        let l2_id = parseInt(popular_exams_data[last_selected_popular_card_index.current].url.split('/')[2]);
        let l2_name = popular_exams_data[last_selected_popular_card_index.current].name;
        // Reset mweb page state if opened from URL else unable to open L2 as component is not get mounted in that case.
        if (resetMwebPageState) resetMwebPageState();
        // Open the L2 page
        openL2PageCommonScreen1Screen2(l2_id, l2_name);
    }

    const showHideSearchModal = (is_show_search_component) => {
        // To show or hide the search modal.
        setShowSearchComponent(is_show_search_component);
    }

    useEffect(() => {
        const toggleModal = () => {
            let url = "/api/v2/live_stats?p=homepage_popular_exams";
            let callback = (eg_this, resp) => {
                // Parsing trending_l2s if response is true and 'trending_l2s' key is available.
                const trending_l2s = resp.status && resp.result.data.trending_l2s ? JSON.parse(resp.result.data.trending_l2s) : [];
                if (resp.status && trending_l2s.length !== 0) {
                    setPopularExamsData(trending_l2s);
                } else {
                    /*
                    When the response status is false, it implies that the popular exam could have been disabled. And if tredning_l2s length is 0 then it implies that no popular exam is available. Hence we trigger opening "All Exams" tab.
                    Also we are explicitly setting "popular_exams_data" to empty array knowing that the original default was empty array, because when the toggling of feature from server happens
                    after the the componenet has been loaded, then it will not become empty array automatically as React will continue to carry last updated value.
                    */
                    setPopularExamsData([]);
                    togglePopularAllExamTab(false);
                }
            }
            egAPICall(url, callback, null, {}, null, true, true, 3)
            url = "/api/v1/ecatalog/L0";
            callback = (eg_this, resp) => {
                setAllExamData(resp.result.data.L0);
            }
            egAPICall(url, callback, null, {}, null, true, true, 3);
        }
        toggleModal();
    }, [togglePopularAllExamTab])

    return {
        all_exams_data,
        popular_exams_data,
        show_search_component,
        togglePopularAllExamTab,
        toggleL2PopularExams,
        openL2PageCommonScreen1Screen2,
        openL2Page,
        showHideSearchModal,
    }
}