import { Component } from 'react';
import styles from './DailyNews.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import InfiniteScroll from 'react-infinite-scroller';
import LoaderImg from '../../general_components/loader/iPhone_loading_2.gif';
import DailyNewsSingleItem from './DailyNewsSingleItem'
import { isIosMwebOpened } from '../../Constant';

export class DailyNews extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: this.props.mweb_page === 'daily_news' ? true : false
        }
    }

    fetchMoreDailyNewsData(page_no) {
        this.props.concatDailyNewsPageData(page_no);
    }

    toggleDailyNewsModal() {
        this.setState({ show: !this.state.show }, () => {
            // This case occurs on mWeb when a user navigates directly to the Daily News section from the home page and then attempts to return to the previous page.
            if (!this.state.show && this.props.mweb_page === 'daily_news') {
                isIosMwebOpened() ? window.history.back() : window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
            }
        });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Modal show={this.state.show} fullscreen={true}>
                        <Modal.Header className={styles.daily_news_modal_header}><MdArrowBackIosNew className={styles.back_arrow_daily_news} onClick={() => this.toggleDailyNewsModal()}></MdArrowBackIosNew> {this.props.translate('courses.daily_news.title')}</Modal.Header>
                        <Modal.Body className={styles.daily_news_modal_body}>
                            <InfiniteScroll
                                pageStart={1}
                                loadMore={(page_no) => { this.fetchMoreDailyNewsData(page_no) }}
                                hasMore={true}
                                loader={<div className="loader" key={0}>
                                    <div className={styles.loading}>
                                        <img className={styles.loading_img} src={LoaderImg} alt="loader_img" />
                                    </div>
                                </div>}
                                useWindow={false}
                                initialLoad={false}
                            >
                                {this.props.dn_data.map((dn, idx_dn) => {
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
}

export default DailyNews