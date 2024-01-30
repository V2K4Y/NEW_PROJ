import { Component, createRef } from 'react';
import styles from "./Articles.module.css";
import ArticleImg from "../l2_assets/exam_updates.png";
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { Loader } from '../../general_components/loader/Loader';
import { randString, getIframeEventHandler } from '../../Constant';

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
            if (this.state.show) {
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

    render() {
        return (
            <div className="row">
                {(() => {
                    if (this.props.article_url !== null) {
                        return (
                            <div className="col-12">
                                <div className={styles.articles_heading}> About Exam </div>
                                <div className={styles.articles_sub_content}>Get to know about the exam you are preparing</div>
                                <div className={`row ${styles.artciles_section_container}`}>
                                    <div className="col-2 align-self-center" style={{ padding: "0" }}>
                                        <img className={styles.articles_img} src={ArticleImg} alt="exam_update_img" />
                                    </div>
                                    <div className={`col-7 align-self-center ${styles.artciles_name}`}>{this.props.l2_name}</div>
                                    <div className="col-3 align-self-center" style={{ padding: "0" }}><button className={styles.get_articles_detail_button} onClick={() => this.toggleModal()}> Get details </button></div>
                                </div>
                                <Modal ref={this.ref_article_modal} show={this.state.show} fullscreen={true} onHide={() => this.toggleModal}>
                                    {this.state.show_loader ? <Loader /> : null}
                                    <Modal.Header className={styles.arcticles_modal_header}><MdArrowBackIosNew className={styles.articles_back_arrow} onClick={() => this.toggleModal()}></MdArrowBackIosNew> About Exam </Modal.Header>
                                    <Modal.Body style={{ padding: "0", height: "100%" }}>
                                        <iframe ref={this.ref_article_iframe} src={this.props.article_url.data} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                                    </Modal.Body>
                                </Modal>
                            </div>
                        )
                    }
                })()}
            </div>
        )
    }
}