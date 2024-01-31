import { Component } from 'react';
import styles from './CurrentAffairs.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { egAPICall } from '../../Constant';
import InfiniteScroll from 'react-infinite-scroller';
import LoaderImg from '../../general_components/loader/iPhone_loading_2.gif';
import dateFormat from 'dateformat';
import { Loader } from '../../general_components/loader/Loader';

export class CurrentAffairs extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_ca_list: false,
            show_ca_details: false,
            ca_details_title: null,
            ca_details_html_data: null,
            show_loader: false
        }
    }

    toggleCurrentAffairListModal() {
        this.setState({ show_ca_list: !this.state.show_ca_list });
    }

    toggleCurrentAffairDetailsModal() {
        this.setState({
            show_ca_details: !this.state.show_ca_details,
        }, () => {
            if (this.state.show_ca_details) {
                // Show loader when the modal is opened
                this.setState({ show_loader: true });
            }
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
        let resp = await egAPICall(url, null);
        // Prepare HTML from the formatted data
        this.setState({
            ca_details_title: resp.result.data.title,
            ca_details_html_data: getHTMLFromData(resp.result.data.content),
            show_loader: false    // Hide loader as the data is loaded
        })
    }

    render() {
        return (
            <div className={`row ${styles.current_affairs_container}`}>
                <div className="col-12" >
                    {!this.props.hide_ca_mini_list
                        ? <div>
                            <div className={styles.current_affairs_heading}>Current Affairs</div>
                            <div className="row">
                                <div className="col-9">
                                    <div className={styles.current_affairs_content}>Latest events happening in country</div>
                                </div>
                                <div className="col-3">
                                    <div className={styles.view_all_current_affairs} onClick={() => this.toggleCurrentAffairListModal()}> View all</div>
                                </div>
                            </div>
                            {this.props.ca_list_data.filter((_, idx_ca) => idx_ca < 3).map((ca, idx_ca) => {
                                return (
                                    <div className={`row ${styles.current_affairs_card}`} key={`filter_list_${idx_ca}`} onClick={() => this.openCurrentAffiarDataById(ca[0])}>
                                        <div className={`col-2 ${styles.calendar_container}`}>
                                            <div className={`${styles.vertical_text_container}`}>
                                                <div className={styles.vertical_text}>{dateFormat(ca[3], "yyyy")}</div>
                                            </div>
                                            <div className={` ${styles.horizontal_text_container}`}>
                                                {/* accessed date here using "ca" instead of using dateFormat to achieve uniformity and avoid design issues in UI*/}
                                                <div className={styles.horizontal_text_1}>{ca[3].split('-')[2]}</div>
                                                <div className={styles.horizontal_text_2}>{dateFormat(ca[3], "mmm")}</div>
                                            </div>
                                        </div>
                                        <div className="col-10">
                                            <div className={styles.current_affairs_name}>{ca[1]}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        : null
                    }
                    <Modal show={this.state.show_ca_list} fullscreen={true}>
                        <Modal.Header className={styles.ca_modal_header}><MdArrowBackIosNew className={styles.back_arrow_ca} onClick={() => this.toggleCurrentAffairListModal()}></MdArrowBackIosNew> Current Affairs</Modal.Header>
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
                                {this.props.ca_list_data.map((ca, idx_ca) => {
                                    return (
                                        <div className={`row ${styles.current_affairs_card}`} key={`list_${idx_ca}`} onClick={() => this.openCurrentAffiarDataById(ca[0])}>
                                            <div className={`col-2 ${styles.calendar_container}`}>
                                                <div className={`${styles.vertical_text_container}`}>
                                                    <div className={styles.vertical_text}>{dateFormat(ca[3], "yyyy")}</div>
                                                </div>
                                                <div className={` ${styles.horizontal_text_container}`}>
                                                    {/* accessed date here using "ca" instead of using dateFormat to achieve uniformity and avoid design issues in UI*/}
                                                    <div className={styles.horizontal_text_1}>{ca[3].split('-')[2]}</div>
                                                    <div className={styles.horizontal_text_2}>{dateFormat(ca[3], "mmm")}</div>
                                                </div>
                                            </div>
                                            <div className="col-10">
                                                <div className={styles.current_affairs_name}>{ca[1]}</div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </InfiniteScroll>
                        </Modal.Body>
                    </Modal>
                    <Modal show={this.state.show_ca_details} fullscreen={true}>
                        {this.state.show_loader ? <Loader /> : null}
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