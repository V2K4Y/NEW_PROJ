import { useCallback, useEffect, useState } from "react";
import { getDownloadedData, getParamValueOrPathNameFromMwebURL, isAppUpdatedToLatestVersion, isIosMwebOpened } from "../Constant";

const useVideosListScreenBase = ({ video_course_api_response }) => {

    const [api_call_data_loading, setApiCallDataLoading] = useState(isAppUpdatedToLatestVersion(5.5) && !isIosMwebOpened() ? true : false);
    const [show_iframe_loader_video_player, setShowIframeLoaderVideoPlayer] = useState(false);
    const [show_iframe_modal_video_player, setShowIframeModalVideoPlayer] = useState(false);
    const [iframe_url_cart_page, setIframeUrlCartPage] = useState(null);
    const [study_material_data, setStudyMaterialData] = useState(null);
    const [show_api_call_error_msg, setShowApiCallErrorMsg] = useState(null);
    const [downloaded_videos_data, setDownloadedVideosData] = useState([]);
    const [iframe_video_player_url, setIframeVideoPlayerUrl] = useState(null);
    const [callback_ref, setcallback_ref] = useState(null);

    const updateDownloadedData = useCallback(() => {
        // Get the downloaded data and remove loader.
        getDownloadedData('video_ds', video_course_api_response.video_course_details[0], (downloaded_videos_data) => {
            setDownloadedVideosData(downloaded_videos_data);
            // Loader state will set to true if 'video_id' is present in URL as it implies the case of playing video from URL
            setApiCallDataLoading(getParamValueOrPathNameFromMwebURL('video_id') ? true : false);
        })
    }, [video_course_api_response.video_course_details]);

    const showStudyMaterialModal = (data) => {
        // DS of data = [pdf_id, pdf_name, video_id, video_name]
        setStudyMaterialData(data);
    }

    const errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return show_api_call_error_msg; }
        setShowApiCallErrorMsg(error_msg);
    }

    const updateIframeVideoPlayerStates = (loader_state, modal_state, video_url = null, callback = null) => {
        setShowIframeLoaderVideoPlayer(loader_state);
        setShowIframeModalVideoPlayer(modal_state);
        setIframeVideoPlayerUrl(video_url);
        setcallback_ref(() => callback);
    }

    const openCartPage = (cart_page_url) => {
        // Open the cart page when to purchase the course.
        setIframeUrlCartPage(cart_page_url);
    }

    const updateLoaderState = (loader_state) => {
        setApiCallDataLoading(loader_state)
    }

    useEffect(() => {
        if (callback_ref) {
            callback_ref();
            // reset after calling
            setcallback_ref(null);
        }
    }, [show_iframe_loader_video_player, show_iframe_modal_video_player, iframe_video_player_url, callback_ref]);

    return {
        api_call_data_loading,
        iframe_url_cart_page,
        study_material_data,
        downloaded_videos_data,
        show_iframe_modal_video_player,
        show_iframe_loader_video_player,
        iframe_video_player_url,
        show_api_call_error_msg,
        updateLoaderState,
        openCartPage,
        updateIframeVideoPlayerStates,
        errorStateHandler,
        showStudyMaterialModal,
        updateDownloadedData,
        setStudyMaterialData
    }
}

export default useVideosListScreenBase;