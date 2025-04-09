import { Component } from 'react';
import styles from './CurrentAffairs.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { egAPICall, isIosMwebOpened, overflow_multiline_text_style } from '../../Constant';
import InfiniteScroll from 'react-infinite-scroller';
import LoaderImg from '../../general_components/loader/iPhone_loading_2.gif';
import dateFormat from 'dateformat';

export class CurrentAffairs extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_ca_list: this.props.mweb_page === 'current_affairs' ? true : false,
            show_ca_details: false,
            ca_details_title: null,
            ca_details_html_data: null,
        }
    }

    toggleCurrentAffairListModal() {
        this.setState({ show_ca_list: !this.state.show_ca_list }, () => {
            // This case occurs on mWeb when a user navigates directly to the Current Affairs section from the home page and then attempts to return to the previous page.
            if (!this.state.show_ca_list && this.props.mweb_page === 'current_affairs') {
                isIosMwebOpened() ? window.history.back() : window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
            }
        });
    }

    toggleCurrentAffairDetailsModal() {
        this.setState({
            show_ca_details: !this.state.show_ca_details,
        });
    }

    fetchMoreCurrentAffairsData(page_no) {
        this.props.concatNewCurrentAffairPageData(page_no);
    }

    async openCurrentAffiarDataById(ca_id) {
        // Open Modal showing details of current affairs.
        this.toggleCurrentAffairDetailsModal();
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
        this.setState({
            ca_details_title: resp.result.data.title,
            ca_details_html_data: getHTMLFromData(resp.result.data.content)
        })
    }

    render() {
        return (
            <div className={`row ${styles.current_affairs_container}`}>
                <div className="col-12" >
                    {!this.props.hide_ca_mini_list
                        ? <div>
                            <div className={styles.current_affairs_heading}>{this.props.translate('courses.current_affairs.title')}</div>
                            <div className="row">
                                <div className="col-9 col-md-10 col-sm-10">
                                    <div className={styles.current_affairs_content}>{this.props.translate('courses.current_affairs.sub_title')}</div>
                                </div>
                                <div className="col-3 col-md-2 col-sm-2">
                                    <div className={styles.view_all_current_affairs} onClick={() => this.toggleCurrentAffairListModal()}> {this.props.translate('courses.common_btn_txt.view_all')}</div>
                                </div>
                            </div>
                            <div className='row'>
                                {this.props.ca_list_data.filter((_, idx_ca) => idx_ca < 3).map((ca, idx_ca) => {
                                    return (
                                        <div className={`col-12 col-md-6 col-sm-6 p-md-2 p-sm-2`} style={{ padding: '0' }} key={`filter_list_${idx_ca}`} onClick={() => this.openCurrentAffiarDataById(ca[0])}>
                                            <div className={`row ${styles.current_affairs_card}`}>
                                                <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                                    <div className='d-flex flex-column align-items-center flex-column justify-content-center h-auto' style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px' }}>
                                                        <div style={{ fontSize: '12px' }}><b>{dateFormat(ca[3], "mmm")}</b></div>
                                                        <div style={{ color: '#B40000', fontSize: '14px' }}><b>{dateFormat(ca[3], "dd")}</b></div>
                                                        <div style={{ fontSize: '11px' }}>{dateFormat(ca[3], "yyyy")}</div>
                                                    </div>
                                                </div>
                                                <div className="col-10 align-self-center">
                                                    <div className={styles.current_affairs_name} style={overflow_multiline_text_style}>{ca[1]}</div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        : null
                    }
                    <Modal show={this.state.show_ca_list} fullscreen={true}>
                        <Modal.Header className={styles.ca_modal_header}><MdArrowBackIosNew className={styles.back_arrow_ca} onClick={() => this.toggleCurrentAffairListModal()}></MdArrowBackIosNew> {this.props.translate('courses.current_affairs.title')}</Modal.Header>
                        <Modal.Body style={{ paddingTop: "0" }}>
                            <InfiniteScroll
                                pageStart={1}
                                loadMore={(page_no) => { this.fetchMoreCurrentAffairsData(page_no) }}
                                hasMore={true}
                                loader={<div className="loader" key={0}>
                                    <div className={styles.loading}>
                                        <img className={styles.loading_img} src={LoaderImg} alt="loader_img" />
                                    </div>
                                </div>}
                                useWindow={false}
                                initialLoad={false}
                            >
                                <div className='row'>
                                    {this.props.ca_list_data.map((ca, idx_ca) => {
                                        return (
                                            <div className={`col-12 col-md-6 col-sm-6 p-md-2 p-sm-2`} style={{ padding: '0px' }} key={`list_${idx_ca}`} onClick={() => this.openCurrentAffiarDataById(ca[0])}>
                                                <div className={`row ${styles.current_affairs_card}`}>
                                                    <div className="col-2 d-flex align-items-center flex-column justify-content-center pe-0">
                                                        <div className='d-flex flex-column align-items-center flex-column justify-content-center h-auto' style={{ background: 'White', fontSize: '10px', padding: '5px 10px', borderRadius: '5px' }}>
                                                            <div style={{ fontSize: '12px' }}><b>{dateFormat(ca[3], "mmm")}</b></div>
                                                            <div style={{ color: '#B40000', fontSize: '14px' }}><b>{dateFormat(ca[3], "dd")}</b></div>
                                                            <div style={{ fontSize: '11px' }}>{dateFormat(ca[3], "yyyy")}</div>
                                                        </div>
                                                    </div>
                                                    <div className="col-10 align-self-center">
                                                        <div className={styles.current_affairs_name} style={overflow_multiline_text_style}>{ca[1]}</div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </InfiniteScroll>
                        </Modal.Body>
                    </Modal>
                    <Modal show={this.state.show_ca_details} fullscreen={true}>
                        <Modal.Header className={styles.ca_modal_header}><MdArrowBackIosNew className={styles.back_arrow_ca} onClick={() => this.toggleCurrentAffairDetailsModal()}></MdArrowBackIosNew>{this.state.ca_details_title}</Modal.Header>
                        <Modal.Body>
                            <div className={styles.current_affairs_details_text} dangerouslySetInnerHTML={{ __html: this.state.ca_details_html_data }}></div>
                        </Modal.Body>
                    </Modal>
                </div>
            </div>
        )
    }
}

export default CurrentAffairs