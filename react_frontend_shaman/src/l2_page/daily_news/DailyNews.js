import { useCallback, useEffect, useState } from 'react';
import styles from './DailyNews.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import InfiniteScroll from 'react-infinite-scroller';
import LoaderImg from '../../general_components/loader/iPhone_loading_2.gif';
import DailyNewsSingleItem from './DailyNewsSingleItem'
import { isIosMwebOpened } from '../../Constant';
import useDailyNews from '../../hooks/useDailyNews';
import { useTranslation } from 'react-i18next';

const DailyNews = ({ mweb_page = null, show_da_list = false, resetShowDaList= null, showErrorDialog = null }) => {
    const {t} = useTranslation();
    const [show, setShow] = useState(mweb_page === 'daily_news');
    const [page, setPage] = useState(1);

    const {dn_data, loading} = useDailyNews(page)

    const loadNextPage = (page_no) => {
        // Update page number to show next set of data
        setPage(page_no);
    };

    const toggleDailyNewsModal = useCallback((hide_modal = false) => {
        if (hide_modal && resetShowDaList) resetShowDaList();
        setShow(prev_state => !prev_state);
    }, [resetShowDaList]);

    useEffect(() => {
        // This case occurs on mWeb when a user navigates directly to the Daily News section from the home page and then attempts to return to the previous page.
        if (!show && mweb_page === 'daily_news') {
            isIosMwebOpened() 
                ? window.history.back() 
                : window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
        }
    }, [show, mweb_page]);

    useEffect(() => {
        if (show_da_list) toggleDailyNewsModal();
    }, [show_da_list, toggleDailyNewsModal]);

    useEffect(() => {
        // If dn_data api call loading completes and if no data is present, then show the error dialog. Checking loading state is necessary, otherwise effect will get exeucted before api call gets complete and show msg dialog.
        if (!loading && !dn_data.length && showErrorDialog) showErrorDialog('daily news');
    }, [dn_data, loading, showErrorDialog])

    return (
        <div className="row">
            <div className="col-12">
                <Modal show={show} fullscreen={true}>
                    <Modal.Header className={styles.daily_news_modal_header}><MdArrowBackIosNew className={styles.back_arrow_daily_news} onClick={() => toggleDailyNewsModal(true)}></MdArrowBackIosNew> {t('courses.daily_news.title')}</Modal.Header>
                    <Modal.Body className={styles.daily_news_modal_body}>
                        <InfiniteScroll
                            pageStart={1}
                            loadMore={loadNextPage}
                            hasMore={true}
                            loader={<div className="loader" key={0}>
                                <div className={styles.loading}>
                                    <img className={styles.loading_img} src={LoaderImg} alt="loader_img" />
                                </div>
                            </div>}
                            useWindow={false}
                            initialLoad={false}
                        >
                            {dn_data.map((dn, idx_dn) => {
                                return (
                                    <DailyNewsSingleItem data={dn} key={idx_dn}/>
                                );
                            })}
                        </InfiniteScroll>
                    </Modal.Body>
                </Modal>
            </div>
        </div>
    )
}


export default DailyNews