import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import $ from 'jquery';
import { BASE_URL, getIframeEventHandler, getParamValueOrPathNameFromMwebURL, randString, removeAllQueryParameterFromURL } from '../Constant';

const useTestSeriesData = ({ l2_id, l2_name, app_features_data, user_data, preserve_modal_show_state, testAppToggleModal }) => {
    const [show_shimmer_test_page_modal, setShowShimmerTestPageModal] = useState(false);
    const [iframe_url_test_tab, setIframeUrlTestTab] = useState(null);
    const [iframe_url_cart_page, setIframeUrlCartPage] = useState(null);

    const ref_l2_modal = useRef();
    const ref_test_page_iframe = useRef();
    const ref_bottom_navigation = useRef();
    const ref_iframe_url_test_tab = useRef(null);
    const last_active_tab = useRef(0);
    const elibrary_ref = useRef();
    const video_ref = useRef();
    // Create each tab ref individually at top level — required by React Hook rules.
    // React doesn't allow calling `useRef()` inside array literals or callbacks.
    const ref_tab_0 = useRef();
    const ref_tab_1 = useRef();
    const ref_tab_2 = useRef();
    const ref_tab_3 = useRef();
    const ref_tab_4 = useRef();
    /* 
        1. useMemo ensures the array of refs has a stable identity across renders.
        2. Without this, `ref_bottom_navigation_tabs` would change on every render, causing unnecessary re-renders or useCallback/useEffect dependency warnings i.e. "The 'ref_bottom_navigation_tabs' array makes the dependencies of useCallback Hook change on every render. To fix this, wrap the initialization of 'ref_bottom_navigation_tabs' in its own useMemo() Hook".
        3. const ref_bottom_navigation_tabs = [useRef(), useRef(), useRef()] - this also throws warning as useRef() calls are inside an array literal, so React cannot track them in the correct order. Internally, React sees this as violating the Rules of Hooks (i.e. hooks required to be called at the top level of a functional component or custom hook)
    */
    const ref_bottom_navigation_tabs = useMemo(() => (
        [ref_tab_0, ref_tab_1, ref_tab_2, ref_tab_3, ref_tab_4]
    ), []);

    const postPurchaseTestSeriesCallback = () => {
        ref_iframe_url_test_tab.current = null;
        setIframeUrlTestTab(null);
    }

    const updateTestPageLangauge = (lang_id) => {
        // Send message to test page to update language when changed from React.
        let msg_child = {
            'if_action': 'update_language',
            'if_data': lang_id
        }
        ref_test_page_iframe.current.contentWindow.postMessage(msg_child, '*');
    }

    const updateTestTabIframeUrl = useCallback((l3_id = null, tabSwitchPostReady) => {
        let url = `${BASE_URL}/tests/${l2_id}/id`;
        let q_args = { 'pextn': 1 };
        if (l3_id !== null) {
            q_args['l3_id'] = l3_id;
        };
        url += `?${$.param(q_args)}&old_mweb_page=1`;

        /*
            1. We use a ref (ref_iframe_url_test_tab) to track the last iframe URL instead of using React state (iframe_url_test_tab). This is a stable reference. Its contents may change, but React doesn’t care because that change won’t re-render the component or affect the memoization of the callback.
            2. If we relied on state for comparison, we'd have to include `iframe_url_test_tab` in the dependency array of this useCallback.
            3. That would cause the callback to be re-created every time the state changes, which in turn would re-create dependent hooks like `tabSwitch` and `openRequiredTab`.
            4. This leads to a dependency cycle where calling this function updates the state → triggers re-renders → causes this function to be re-defined → retriggers effects — resulting in unintended repeated executions.
            5. By using a ref, we persist the last URL across renders without triggering re-renders or redefinitions, effectively breaking the cycle and keeping the hook logic stable.
        */
        if (url === ref_iframe_url_test_tab.current) {
            tabSwitchPostReady();
            return;
        }
        if (l3_id === null && ref_iframe_url_test_tab.current !== null) {
            tabSwitchPostReady();
            return;
        }

        ref_iframe_url_test_tab.current = url;
        setIframeUrlTestTab(url);
    }, [l2_id]);

    const tabSwitch = useCallback((idx_tab, l3_id = null) => {
        // Define a common callback function that should be called after tab switching is over.
        const tabSwitchPostReady = () => {
            setShowShimmerTestPageModal(false);
        };
        if (idx_tab === 1) setShowShimmerTestPageModal(true);

        // Hide last active tab in L2 Page
        ref_bottom_navigation_tabs[last_active_tab.current].current.style.display = "none";
        // Show the current passed tab index in L2 Page
        ref_bottom_navigation_tabs[idx_tab].current.style.display = "block";
        // Update bottom navigation UI
        ref_bottom_navigation.current.tabSwitch(idx_tab);
        last_active_tab.current = idx_tab;
        // Update the UI inside the displayed tab
        if (idx_tab === 1) {
            updateTestTabIframeUrl(l3_id, tabSwitchPostReady);
            if (getParamValueOrPathNameFromMwebURL('test_id')) {
                // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                removeAllQueryParameterFromURL();
            }
        } else if (idx_tab === 2) {
            if (app_features_data?.ft_allow_e_library && elibrary_ref.current) {
                // Call function on Parent, which forwards to Child
                elibrary_ref.current.calculateDescriptionHeight();
            }
        } else if (idx_tab === 3) {
            if (app_features_data?.video_course_ids.length === 1 && video_ref.current) {
                // Call function on Parent, which forwards to Child
                video_ref.current.calculateDescriptionHeight();
            }
        }
    }, [app_features_data, updateTestTabIframeUrl, ref_bottom_navigation_tabs]);

    const openRequiredTab = useCallback(() => {
        // Update the browser url with selected l2 id and name
        const formatL2Name = (l2_name) => {
            // Here we are formatting the L2 name to show in URL 
            // Convert the input to lowercase
            let formatted_l2_name = l2_name.toLowerCase();
            // Replace special characters with hyphens
            formatted_l2_name = formatted_l2_name.replace(/[^a-z0-9]+/g, '-');
            // Trim hyphens from the beginning and end
            formatted_l2_name = formatted_l2_name.replace(/^-+|-+$/g, '');
            return formatted_l2_name;
        }
        const current_url = new URL(window.location.href);
        // Update the browser URL
        window.history.replaceState(null, '', `${current_url.origin}/tests/${l2_id}/${formatL2Name(l2_name)}${current_url.search}`);

        // Open the page based on the query parameter present in mweb url
        const idx_map = { 'test_id': 1, 'ebco_id': 2, 'vdco_id': 3, 'lcco_id': 4 };
        for (const param of Object.keys(idx_map)) {
            // Open the corresponding tab and return if any parameter from 'idx_map' dictionary is present in mweb url else execute the general flow
            if (getParamValueOrPathNameFromMwebURL(param)) {
                tabSwitch(idx_map[param]);
                return;
            }
        }
        /* 
            1. The URLs for trending exams and the test sections in "Explore All Exams" are of similar nature. For trending exams, we need to open the L2 page of the exam, while for test sections, we need to open the test screen of that L2, that is handled above
            2. If control reaches here then it means mweb_url does not contain any query parameter from 'idx_map' dictionary and it is the case of trending exams and hence query parameter is removed here as it is no longer needed
        */
        removeAllQueryParameterFromURL();
        if (app_features_data?.tests_available) {
            // If tests available, switch the tab to 0th position, otherwise switch it to 2nd position
            tabSwitch(0);
        } else if (app_features_data?.ft_allow_e_library > 0) {
            tabSwitch(2)
        } else if (app_features_data?.video_course_ids.length > 0) {
            tabSwitch(3);
        } else if (app_features_data?.ft_allow_live_classes) {
            tabSwitch(4);
        }
    }, [l2_id, l2_name, tabSwitch, app_features_data]);

    useEffect(() => {
        // Return if app_features_data is empty
        if (!Object.keys(app_features_data).length) return;
        openRequiredTab();
        /*
            Add the event listener to iframe when modal is being opened for the first time.
            We validate whether the modal is being opened for the first time using "preserve_modal_show_state".
            It was the created to solve the problem of updating an already opened L2 modal with newly choosen L2 course of interest.
        */
        if (!preserve_modal_show_state) {
            const ev_sign = randString(); ref_test_page_iframe.current.setAttribute('ev_sign', ev_sign);
            getIframeEventHandler(ref_l2_modal, ref_test_page_iframe, ev_sign, (e) => {
                // Event based actions
                if (e.data.if_action === 'page_loaded') {
                    setShowShimmerTestPageModal(false);
                    // As per user's email, tell AngularJS to hide the payment's section
                    if (user_data.email === 'androiddemosupport@testseries.com') {
                        let msg_child = {
                            'if_action': 'iphone_no_packages',
                        }
                        ref_test_page_iframe.current.contentWindow.postMessage(msg_child, '*');
                    }
                } else if (e.data.if_action === 'test_start_link_clicked') {
                    testAppToggleModal(e.data.if_data);
                } else if (e.data.if_action === 'checkout_button_clicked') {
                    // Update the state "iframe_url_cart_page". This will also result in opening the cart page modal.
                    setIframeUrlCartPage(BASE_URL + e.data.if_data + `&l2_id=${l2_id}`);
                }
            }, false);
        }
    }, [l2_id, app_features_data, openRequiredTab, preserve_modal_show_state, user_data, testAppToggleModal]);

    useEffect(() => {
        if (!l2_id) return;
        ref_iframe_url_test_tab.current = null
        setIframeUrlTestTab(null);
    }, [l2_id]);

    return {
        show_shimmer_test_page_modal,
        iframe_url_test_tab,
        iframe_url_cart_page,
        ref_l2_modal,
        ref_test_page_iframe,
        ref_bottom_navigation,
        ref_bottom_navigation_tabs,
        elibrary_ref,
        video_ref,
        tabSwitch,
        updateTestPageLangauge,
        setIframeUrlCartPage,
        postPurchaseTestSeriesCallback
    };
};

export default useTestSeriesData;