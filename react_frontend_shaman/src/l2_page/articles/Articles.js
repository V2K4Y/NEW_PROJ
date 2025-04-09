import { Component, createRef } from 'react';
import styles from "./Articles.module.css";
import ArticleImg from "../l2_assets/exam_updates.webp";
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { Loader } from '../../general_components/loader/Loader';
import { randString, getIframeEventHandler, getCourseOrExamKeyword, overflow_multiline_text_style } from '../../Constant';

export default class Articles extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false
        }
        this.ref_article_iframe = createRef();
        this.ref_article_modal = createRef();
    }

    toggleModal() {
        this.setState({
            show: !this.state.show,
        }, () => {
            if (this.state.show && this.props.article_url !== null) {
                // Show loader as the modal is opened
                this.setState({ show_loader: true });
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_article_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_article_modal, this.ref_article_iframe, ev_sign, (e) => {
                    if (e.data.if_action === 'page_loaded') {
                        this.setState({ show_loader: false });
                    }
                    else if (e.data.if_action === 'article_link_clicked') {
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': e.data.if_data
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                });
            }
        });
    }

    modalOnEnteredCallback() {
        // Target all the anchor elements to enable click event on it.
        let anchor_array = this.ref_article_modal.current.dialog.getElementsByClassName('modal-body')[0].getElementsByTagName('a');
        for (const node of anchor_array) {
            let href = node.href;
            // To check relative url
            if (href.indexOf('/') === 0) {
                href = window.location.origin + href;
            }
            if (node.href) {
                node.style.color = "#9f1d1d";
                node.style.textDecoration = "underline";
                node.removeAttribute("href");
            }
            node.addEventListener('click', ((url) => {
                // If url is not present for some anchor tags then app will get crashed. So, Swift will only receive the event if url is present.
                if (url) {
                    return function () {
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': url
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                }
            })(href));
        };
    }

    render() {
        return (
            <div className="row">
                {(() => {
                    return (
                        <div className="col-12">
                            <div className={styles.articles_heading}> {this.props.translate('courses.articles.about')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`).toUpperCase()}</div>
                            <div className={`row m-0 ${styles.artciles_section_container}`}>
                                <div className="col-2 col-md-1 col-sm-1 align-self-center" style={{ padding: "0" }}>
                                    <img className={styles.articles_img} src={ArticleImg} alt="exam_update_img" />
                                </div>
                                <div className={`col-7 col-md-9 col-sm-9 align-self-center ${styles.artciles_name}`} style={overflow_multiline_text_style}>{this.props.l2_name}</div>
                                <div className="col-3 col-md-2 col-sm-2 align-self-center" style={{ textAlign: 'right' }}><button className={styles.get_articles_detail_button} onClick={() => this.toggleModal()}> {this.props.translate('courses.articles.details')} </button></div>
                            </div>
                            <Modal ref={this.ref_article_modal} show={this.state.show} fullscreen={true} onHide={() => this.toggleModal} onEntered={() => { this.modalOnEnteredCallback() }}>
                                {this.state.show_loader ? <Loader /> : null}
                                <Modal.Header className={styles.arcticles_modal_header}><MdArrowBackIosNew className={styles.articles_back_arrow} onClick={() => this.toggleModal()}></MdArrowBackIosNew>{this.props.translate('courses.articles.about')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`).toUpperCase()} </Modal.Header>
                                <Modal.Body style={{ padding: "0", height: "100%" }}>
                                {this.props.article_url !== null
                                    ? <iframe ref={this.ref_article_iframe} src={this.props.article_url.data} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                                    : <div>
                                        {this.props.article_data.map((data, idx) => {
                                            return (
                                                <div key={idx} style={{ margin: '0 12px' }}>
                                                    <div style={{ fontSize: '30px', color: 'rgb(184, 30, 30)', marginTop: '5px' }}>{data.card_title}</div>
                                                    <div dangerouslySetInnerHTML={{ __html: data.card_desc }} style={{ backgroundColor: 'rgba(200, 200, 200, 0.18)', padding: '8px', fontFamily: 'poppins' }} ></div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                }
                                </Modal.Body>
                            </Modal>
                        </div>
                    )
                })()}
            </div>
        )
    }
}