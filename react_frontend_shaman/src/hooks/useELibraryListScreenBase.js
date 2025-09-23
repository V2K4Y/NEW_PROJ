import { useCallback, useEffect, useRef, useState } from "react";
import { getDownloadedData, isAppUpdatedToLatestVersion, isIosMwebOpened } from "../Constant";

export const useELibraryListScreenBase = ({ elibrary_course_api_response }) => {
    const [iframe_url_cart_page, setIframeUrlCartPage] = useState(null);
    const [api_call_data_loading, setApiCallDataLoading] = useState(false);
    const [show_api_call_error_msg, setShowApiCallErrorMsg] = useState(null);
    const [downloaded_ebook_data, setDownloadedEbookData] = useState(isIosMwebOpened() ? [] : null);
    const [loader_text, setLoaderText] = useState(null);
    const [search_filter_data, setSearchFilterData] = useState(elibrary_course_api_response[6]);

    const childRef = useRef();

    // Forward the 'calculateDescriptionHeight' function to the course highlight and description(child compoennt)
    const calculateDescriptionHeight = () => {
        if (childRef.current?.calculateDescriptionHeight) {
            childRef.current.calculateDescriptionHeight();
        }
    };

    const updateDownloadedData = useCallback(() => {
        // Get the downloaded data and remove loader.
        getDownloadedData('elib_ds', elibrary_course_api_response[0], (downloaded_ebook_data) => {
            setDownloadedEbookData(downloaded_ebook_data);
            setApiCallDataLoading(false);
        })
    }, [elibrary_course_api_response])

    const errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return show_api_call_error_msg; }
        setShowApiCallErrorMsg(error_msg);
    }

    const updateLoaderState = (loader_state) => {
        setApiCallDataLoading(loader_state);
        // Reset the loader text state to null.
        if (!loader_state) {
            updateLoaderText(null);
        }
    }

    const updateLoaderText = (loader_text) => {
        setLoaderText(loader_text);
    }

    const openCartPage = (cart_page_url) => {
        // Open the cart page when to purchase the course.
        setIframeUrlCartPage(cart_page_url);
    }

    useEffect(() => {
        if (isAppUpdatedToLatestVersion(5.0) && !isIosMwebOpened()) {
            // Only get executed when app is updated.
            setApiCallDataLoading(true);
            setDownloadedEbookData(null)
            updateDownloadedData();
        }
    }, [updateDownloadedData])

    useEffect(() => {
        calculateDescriptionHeight();
    }, []);

    return {
        iframe_url_cart_page,
        api_call_data_loading,
        downloaded_ebook_data,
        loader_text,
        search_filter_data,
        childRef,
        show_api_call_error_msg,
        setIframeUrlCartPage,
        errorStateHandler,
        updateLoaderState,
        openCartPage,
        setSearchFilterData,
        updateLoaderText,
        updateDownloadedData
    }
}