import { useCallback, useEffect, useState } from "react";
import { egAPICall, downloadData, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, isPWAApp, getL2CourseAndItemNameForDownload, isIosOrAndroidOpened, isAppUpdatedToLatestVersion, BASE_URL, isIosMwebOpened } from '../Constant';

const useELibraryCardData = ({ state, handlers }) => {

    const {video_pdf, course_api_response, data,  downloaded_ebook_data} = state;
    const {updateLoaderState, errorStateHandler, openCartPage, updateDownloadedData, updateLoaderText} = handlers;

    const [ebook_download_completed, setEbookDownloadCompleted] = useState(false);
    const [show_progress_bar, setShowProgressBar] = useState(false);
    const [download_percent, setDownloadPercent] = useState(0);
    const [open_pdf_url_pwa, setOpenPdfUrlPwa] = useState(null);

    const getEbookData = useCallback (async (ebook_file_id, successCallback, errorCallback, is_download = false, is_video_pdf = false) => {
        // To get the url of e-book/video pdf.
        let opt_req_parameters = {};
        if (is_video_pdf) {
            if (video_pdf === 'video_course_pdf') {
                opt_req_parameters = {
                    data: {
                        'action': 'get_study_material_dropbox_file_url',
                        'course_id': course_api_response[0],
                        'video_id': data[2],
                        'dropbox_file_id': ebook_file_id
                    },
                    method: 'POST'
                };
            } else {
                opt_req_parameters = {
                    data: {
                        'action': 'get_live_class_study_material_dropbox_file_url',
                        'course_id': course_api_response[0],
                        'live_class_id': data[2],
                        'dropbox_file_id': ebook_file_id
                    },
                    method: 'POST'
                };
            }
        } else {
            opt_req_parameters = {
                data: {
                    'action': 'get_ebook_course_selected_ebook_open_url',
                    'course_id': course_api_response[0],
                    'dropbox_ebook_file_id': ebook_file_id
                },
                method: 'POST'
            };
            if (is_download) {
                opt_req_parameters['data']['request_for_download'] = 'download_ebook';
            }
        }
        // API call for pdf url
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            // Callback to be executed either to download ebook or open it directly.
            successCallback(resp.result.data);
        } else {
            errorStateHandler(resp.msg);
            errorCallback();
        }
    }, [course_api_response, data, errorStateHandler, video_pdf])

    const eBookClickHandler = useCallback(async (dropbox_ebook_file_id, is_video_pdf = false) => {
        // Add a global function which Swift can call when passing control to React
        window.eBookViewClose = (ebook_code) => {
            /*
                This function is called when ebook is successfully opened or when when there is any error.
                Code number significance: 1 shows that ebook is successfully opened and all other code signifies that error has been occurred. 
                      1 - Ebook opened successfully
                    100 - Missing PDF data received from React
                    101 - Malformed PDF URL format
                    102 - Failed to parse PDF data from User Default storage
                    103 - PDF Document is nil
             */
            if (ebook_code !== 1) {
                // Show the error message if pdf is invalid
                errorStateHandler(`An error occurred while opening the PDF. Error Code: ${ebook_code}`);
            }
            updateLoaderState(false);
        }

        if (!is_video_pdf && isAppUpdatedToLatestVersion(6.4) && Object.keys(downloaded_ebook_data).includes(dropbox_ebook_file_id)) {
            // If ebook id present, then open from downloade storage
            let msg_wv = {
                'wv_action': 'open_ebook_pdf',
                'wv_data': isAppUpdatedToLatestVersion(7.2) && isIosOrAndroidOpened()
                        ? JSON.stringify({
                            'ebook_data': downloaded_ebook_data[dropbox_ebook_file_id][1],
                            'ebook_id': dropbox_ebook_file_id
                        })
                        : downloaded_ebook_data[dropbox_ebook_file_id][1]
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            return;
        }

        updateLoaderState(true);
        await getEbookData(
            dropbox_ebook_file_id,
            (ebook_data) => {
                if (isPWAApp()) {
                    const url = `${BASE_URL}/static/media/open_ebook_mweb.html?digest=${btoa(JSON.stringify(is_video_pdf ? ebook_data.dropbox_temp_link : ebook_data))}`;
                    setOpenPdfUrlPwa(url);
                    return;
                }
                const ebook_pdf_data = is_video_pdf ? ebook_data.dropbox_temp_link : ebook_data
                // Sending msg to Swift to open pdf
                let msg_wv = {
                    'wv_action': 'open_ebook_pdf',
                    'wv_data': isAppUpdatedToLatestVersion(7.2) && isIosOrAndroidOpened()
                                ? JSON.stringify({
                                    'ebook_data': ebook_pdf_data,
                                    'ebook_id': dropbox_ebook_file_id
                                })
                                : ebook_pdf_data
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            },
            () => updateLoaderState(false),
            false, 
            is_video_pdf
        );

        if (getParamValueOrPathNameFromMwebURL('ebook_id')) {
            removeAllQueryParameterFromURL();
        }
    }, [ downloaded_ebook_data, errorStateHandler, 
   updateLoaderState, setOpenPdfUrlPwa, getEbookData])

    const updateProgressBarState = useCallback((show_progress_bar) => {
        setShowProgressBar(show_progress_bar);
    },[])

    const downloadEbook = useCallback(async (course_id, course_name, download_item_id, download_item_name, override_function_definition_to_resume_download = false) => {
         /*
            1. This function is invoked in two scenarios:
                (i) When the user taps the download icon.
                (ii) When the user returns to the screen and the download is still in progress.
            
            2. The 'override_function_definition_to_resume_download' parameter indicates the context in which the function is called.
                - If true, it means the function is being called to resume an ongoing download and we need to override the global window functions defined in Constant.js.
        */
        const updateLoaderOrProgressBarState = (state_value) => {
            isIosMwebOpened() ? updateLoaderState(state_value) : updateProgressBarState(state_value);
        }
        updateLoaderOrProgressBarState(true);

        // Get the e-book url and send message to Swift to download it.
        await getEbookData(
            download_item_id,
            (ebook_data) => {
                // It will return the array containing [l2_name, course_name, download_item_name]
                // If app is updated, then it will return the encoded values to prevent any invalid string character error
                const download_data_name_list = getL2CourseAndItemNameForDownload(`${ebook_data.l2_name}`, `${course_name}`, `${download_item_name}`);
                // Message send to Swift to start the download and execute post download function.
                downloadData(ebook_data.l2_id, download_data_name_list[0], course_id, download_data_name_list[1], download_item_id, download_data_name_list[2], ebook_data.dropbox_temp_link, 'elib_ds', updateProgressBarState, errorStateHandler, () => {
                    setEbookDownloadCompleted(true);
                    updateDownloadedData();
                }, (percent) => {
                    setDownloadPercent(percent)
                }, updateLoaderState, updateLoaderText, override_function_definition_to_resume_download)
            },
            () => updateLoaderOrProgressBarState(false),
            true
        );
    },[updateLoaderState, updateProgressBarState, errorStateHandler,  updateDownloadedData, getEbookData, updateLoaderText])

    const hidePWAOpenPDFModalAndLoader = () => {
        setOpenPdfUrlPwa(null);
        updateLoaderState(false);
    }

    useEffect(()=> {
        // To check whether we need to open the pdf. This case implies that user navigates here from URL.
        const ebook_id = getParamValueOrPathNameFromMwebURL('ebook_id');
        if (ebook_id !== null && ebook_id === data[0]) {
            if (data[2] || course_api_response[7]) {
                eBookClickHandler(data[0], false);
            } else {
                openCartPage(BASE_URL + `/cart/exam_package/0?ebco_id=${course_api_response[0]}`);
                removeAllQueryParameterFromURL();
            }
        }

        // Call the "downloadEbook" function if 'ongoing_download_data' is present and it contains the same course and ebook course id to update the download progress percent.
        if (window.ongoing_download_data && window.ongoing_download_data[2] === course_api_response[0] && window.ongoing_download_data[4] === data[0]) {
            downloadEbook(window.ongoing_download_data[2], window.ongoing_download_data[3], window.ongoing_download_data[4], window.ongoing_download_data[5], true);
        }
    }, [data, course_api_response, openCartPage, downloadEbook, eBookClickHandler])

    return{
        ebook_download_completed,
        show_progress_bar,
        download_percent,
        open_pdf_url_pwa,
        hidePWAOpenPDFModalAndLoader,
        eBookClickHandler,
        downloadEbook
    }
}

export default useELibraryCardData;