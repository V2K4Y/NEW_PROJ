import { useState, useEffect, useCallback } from 'react';
import styles from './CurrentAffairs.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { egAPICall, isIosMwebOpened, overflow_multiline_text_style } from '../../Constant';
import InfiniteScroll from 'react-infinite-scroller';
import LoaderImg from '../../general_components/loader/iPhone_loading_2.gif';
import dateFormat from 'dateformat';
import useCurrentAffairs from '../../hooks/useCurrentAffairs';
import { useTranslation } from 'react-i18next';

const CurrentAffairs = ({ hide_ca_mini_list, mweb_page, show_full_ca_list = false, resetShowFullCaList = null, showErrorDialog = null }) => {
    const {t} = useTranslation();
    const [show_ca_list, setShowCaList] = useState(mweb_page === 'current_affairs');
    const [show_ca_details, setShowCaDetails] = useState(false);
    const [ca_details_title, setCaDetailsTitle] = useState(null);
    const [ca_details_html_data, setCaDetailsHtmlData] = useState(null);
    const [page, setPage] = useState(1);

    const {ca_list_data, loading} = useCurrentAffairs(page);

    const loadNextPage = (page_no) => {
        // Update page number to show next set of data
        setPage(page_no);
    };

    const toggleCurrentAffairListModal = useCallback((hide_modal = false) => {
        /* 
            1. Using useCallback to memoize the toggle function to ensure referential stability across renders. Only recreate this function when its dependency changes. Otherwise, reuse the memoized function from the previous render."
            2. This is important because this function is used inside a useEffect dependency array.
            3. Without useCallback, a new function reference is created on each render, which would cause the useEffect depending on it to run every time — even when show_full_ca_list hasn't changed. By memoizing toggleCurrentAffairListModal, the effect only runs when actual dependencies change.
            4. 'resetShowFullCaList' is defined when this component is called from 'DailyNewsAndCurrentAffairs'.
        */
        if (hide_modal && resetShowFullCaList) resetShowFullCaList();
        setShowCaList(prev_state => !prev_state);
    }, [resetShowFullCaList]);

    const toggleCurrentAffairDetailsModal = () => {
        setShowCaDetails(!show_ca_details);
    };

    const openCurrentAffiarDataById = async (ca_id) => {
        // Open Modal showing details of current affairs.
        toggleCurrentAffairDetailsModal();

        function getHTMLFromData(data) {
            let final_html = '<div class= "ca_html_content">';
            for (let element of JSON.parse(data)) {
                final_html += `<p>${element}<p><hr>`;
            }
            final_html += '<div>';
            return final_html;
        }
        // Get the selected CA data from API
        let url = `/api/v1/currentAffairs?action=get_single_current_affair_by_id&id=${ca_id}`;
        let resp = await egAPICall(url, null, null, {}, null, true, true, 6);
        // Prepare HTML from the formatted data
        setCaDetailsTitle(resp.result.data.title);
        setCaDetailsHtmlData(getHTMLFromData(resp.result.data.content));
    };

    useEffect(() => {
        if (!show_ca_list && mweb_page === 'current_affairs') {
            isIosMwebOpened()
                ? window.history.back()
                : window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
        }
    }, [show_ca_list, mweb_page]);

    useEffect(() => {
        // This case occurred when this component is called from 'DailyNewsAndCurrentAffairs'.
        if (show_full_ca_list) toggleCurrentAffairListModal();
    }, [show_full_ca_list, toggleCurrentAffairListModal]);

    useEffect(() => {
        // If ca_list_data api call loading completes and if no data is present, then show the error dialog. Checking loading state is necessary, otherwise effect will get exeucted before api call gets complete and show msg dialog.
        if (!loading && !ca_list_data.length && showErrorDialog) showErrorDialog('current affairs');
    }, [ca_list_data, loading, showErrorDialog])

    return (
        <>
            {ca_list_data.length > 0
                ? <div className={`row ${styles.current_affairs_container}`}>
                    <div className="col-12">
                        {!hide_ca_mini_list
                            ? <div>
                                <div className={styles.current_affairs_heading}>{t('courses.current_affairs.title')}</div>
                                <div className="row">
                                    <div className="col-9 col-md-10 col-sm-10">
                                        <div className={styles.current_affairs_content}>{t('courses.current_affairs.sub_title')}</div>
                                    </div>
                                    <div className="col-3 col-md-2 col-sm-2">
                                        <div className={styles.view_all_current_affairs} onClick={() => toggleCurrentAffairListModal(true)}>
                                            {t('courses.common_btn_txt.view_all')}
                                        </div>
                                    </div>
                                </div>
                                <div className="row">
                                    {ca_list_data.filter((_, idx_ca) => idx_ca < 3).map((ca, idx_ca) => (
                                        <div
                                            className="col-12 col-md-6 col-sm-6 p-md-2 p-sm-2"
                                            style={{ padding: '0' }}
                                            key={`filter_list_${idx_ca}`}
                                            onClick={() => openCurrentAffiarDataById(ca[0])}
                                        >
                                            <div className={`row ${styles.current_affairs_card}`}>
                                                <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                                    <div className="d-flex flex-column align-items-center flex-column justify-content-center h-auto" style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px' }}>
                                                        <div style={{ fontSize: '12px' }}><b>{dateFormat(ca[3], 'mmm')}</b></div>
                                                        <div style={{ color: '#B40000', fontSize: '14px' }}><b>{dateFormat(ca[3], 'dd')}</b></div>
                                                        <div style={{ fontSize: '11px' }}>{dateFormat(ca[3], 'yyyy')}</div>
                                                    </div>
                                                </div>
                                                <div className="col-10 align-self-center">
                                                    <div className={styles.current_affairs_name} style={overflow_multiline_text_style}>{ca[1]}</div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            : null
                        }


                        <Modal show={show_ca_list} fullscreen={true}>
                            <Modal.Header className={styles.ca_modal_header}>
                                <MdArrowBackIosNew className={styles.back_arrow_ca} onClick={() => toggleCurrentAffairListModal(true)} />
                                {t('courses.current_affairs.title')}
                            </Modal.Header>
                            <Modal.Body style={{ paddingTop: '0' }}>
                                <InfiniteScroll
                                    pageStart={1}
                                    loadMore={loadNextPage}
                                    hasMore={true}
                                    loader={
                                        <div className="loader" key={0}>
                                            <div className={styles.loading}>
                                                <img className={styles.loading_img} src={LoaderImg} alt="loader_img" />
                                            </div>
                                        </div>
                                    }
                                    useWindow={false}
                                    initialLoad={false}
                                >
                                    <div className="row">
                                        {ca_list_data.map((ca, idx_ca) => (
                                            <div
                                                className="col-12 col-md-6 col-sm-6 p-md-2 p-sm-2"
                                                style={{ padding: '0px' }}
                                                key={`list_${idx_ca}`}
                                                onClick={() => openCurrentAffiarDataById(ca[0])}
                                            >
                                                <div className={`row ${styles.current_affairs_card}`}>
                                                    <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                                        <div className="d-flex flex-column align-items-center flex-column justify-content-center h-auto" style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px' }}>
                                                            <div style={{ fontSize: '12px' }}><b>{dateFormat(ca[3], 'mmm')}</b></div>
                                                            <div style={{ color: '#B40000', fontSize: '14px' }}><b>{dateFormat(ca[3], 'dd')}</b></div>
                                                            <div style={{ fontSize: '11px' }}>{dateFormat(ca[3], 'yyyy')}</div>
                                                        </div>
                                                    </div>
                                                    <div className="col-10 align-self-center">
                                                        <div className={styles.current_affairs_name} style={overflow_multiline_text_style}>{ca[1]}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </InfiniteScroll>
                            </Modal.Body>
                        </Modal>

                        <Modal show={show_ca_details} fullscreen={true}>
                            <Modal.Header className={styles.ca_modal_header}>
                                <MdArrowBackIosNew className={styles.back_arrow_ca} onClick={toggleCurrentAffairDetailsModal} />
                                {ca_details_title}
                            </Modal.Header>
                            <Modal.Body>
                                <div className={styles.current_affairs_details_text} dangerouslySetInnerHTML={{ __html: ca_details_html_data }}></div>
                            </Modal.Body>
                        </Modal>
                    </div>
                </div>
                : null
            }
        </>
    );
};

export default CurrentAffairs;