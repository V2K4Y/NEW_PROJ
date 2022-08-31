import { Component, createRef } from 'react';
import { Carousel } from 'react-bootstrap';
import styles from './OfferBanner.module.css';
import { BASE_URL } from '../../Constant';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
export class OfferBanner extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false,
            cart_page_iframe_url: "",
            hide_confirm_page_header: false
        }
        this.success_iframe_component = createRef();
    }

    generateOfferUrlAndOpenModal(ts_pack_id, book_pack_id, pi_pack_id, coupon_code) {
        let extra_q_str = "?source=homepage_banner";
        if (coupon_code) {
            extra_q_str = "?q=" + btoa(coupon_code) + "&source=homepage_banner";
        }
        let url = BASE_URL;
        if (ts_pack_id) {
            url += `/cart/exam_package/${ts_pack_id}` + extra_q_str;
        }
        if (book_pack_id) {
            url += `/cart/exam_package/${book_pack_id}` + extra_q_str;
        }
        if (pi_pack_id) {
            url += `/cart/exam_package/${pi_pack_id}` + extra_q_str;
        }

        // Update the state "cart_page_iframe_url"
        this.setState({ cart_page_iframe_url: url });
        // Open the modal
        this.offerBannerToggleModal();
    };

    openBrandingOfferUrl(target_url) {
        if (window.webkit !== undefined) {
            let msg_wv = {
                'wv_action': 'open_branding_offer_url',
                'wv_data': target_url
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv))
        } else {
            alert("Not opened inside iOS")
        }
    }

    offerBannerToggleModal() {
        this.setState({
            show: !this.state.show,
        }, () => {
            if (this.state.show) {
                // Add the event listener to iframe
                let event_method = this.success_iframe_component.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.success_iframe_component.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                eventer(message_event, (e) => {
                    if (e.data.if_action === 'open_l2_home_page') {
                        // closing offer banner modal  the modal
                        this.offerBannerToggleModal();
                        this.setState({
                            hide_confirm_page_header: false
                        });
                    }
                    if (e.data.if_action === 'payment_modal_open') {
                        this.setState({ hide_confirm_page_header: true });
                    }
                    if (e.data.if_action === 'payment_modal_closed') {
                        this.setState({ hide_confirm_page_header: false });
                    }
                });
            }
        });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Carousel indicators={true} interval={3000} controls={false}>
                        {this.props.offer_banner_data.map((data, idx_banner) => {
                            return (
                                <Carousel.Item className={styles.offer_banner_img_container} key={`offer_img${idx_banner}`}>
                                    <div style={{ display: data[1] === 1 ? 'block' : 'none' }} onClick={() => { this.openBrandingOfferUrl(`${JSON.parse(data[0]).target_url}`) }}>
                                        <img src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} className={styles.offer_banner_img} alt="offer img" />
                                    </div>
                                    <div style={{ display: data[1] === 2 ? 'block' : 'none' }} onClick={() => { this.generateOfferUrlAndOpenModal(data[2], data[3], data[4], JSON.parse(data[0]).coupon_code) }}>
                                        <img src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} className={styles.offer_banner_img} alt="offer img" />
                                    </div>
                                </Carousel.Item>
                            );
                        })}
                    </Carousel>
                    <Modal show={this.state.show} fullscreen={true} onHide={() => this.offerBannerToggleModal}>
                        <Modal.Header style={{ display: this.state.hide_confirm_page_header ? 'none' : 'block' }} className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.offerBannerToggleModal()}></MdArrowBackIosNew>Confirm Purchase</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom} style={{ padding: "0" }}>
                            <iframe ref={this.success_iframe_component} src={this.state.cart_page_iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} />
                        </Modal.Body>
                    </Modal>
                </div>
            </div>
        )
    }
}

export default OfferBanner