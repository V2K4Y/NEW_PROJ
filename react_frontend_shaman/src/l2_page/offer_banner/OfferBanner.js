import { Component } from 'react';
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
        }
    }

    generateOfferUrl(ts_pack_id, book_pack_id, pi_pack_id, coupon_code) {
        let url = "";
        if (coupon_code) {
            url = "?q=" + btoa(coupon_code) + "&source=homepage_banner";
        }
        else {
            url = "?source=homepage_banner";
        }
        url = "/cart/exam_package/0" + url;
        if (ts_pack_id) {
            url += `&ts_pack_id=${ts_pack_id}`;
        }
        if (book_pack_id) {
            url += `&book_pack_id=${book_pack_id}`;
        }
        if (pi_pack_id) {
            url += `&pi_pack_id=${pi_pack_id}`;
        }
        return url;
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

    toggleModal() {
        this.setState({ show: !this.state.show });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Carousel indicators={false} interval={3000} controls={false}>
                        {this.props.offer_banner_data.map((data, idx_banner) => {
                            return (
                                <Carousel.Item key={`offer_img${idx_banner}`}>
                                    <div className={styles.offer_banner_img_container}>
                                        <div style={{ display: data[1] === 1 ? 'block' : 'none' }} onClick={() => { this.openBrandingOfferUrl(`${JSON.parse(data[0]).target_url}`) }}><img src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} className={styles.offer_banner_img} alt="offer img" /></div>
                                        <div style={{ display: data[1] === 2 ? 'block' : 'none' }} onClick={() => this.toggleModal()}><img src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} className={styles.offer_banner_img} alt="offer img" /></div>
                                        <Modal show={this.state.show} fullscreen={true} onHide={() => this.toggleModal}>
                                            <Modal.Header className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.toggleModal()}></MdArrowBackIosNew>Payment mode</Modal.Header>
                                            <Modal.Body className={styles.modal_margin_bottom} style={{ padding: "0" }}>
                                                <iframe src={`${BASE_URL}${this.generateOfferUrl(data[2], data[3], data[4], JSON.parse(data[0]).coupon_code)}`} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} />
                                            </Modal.Body>
                                        </Modal>
                                    </div>
                                </Carousel.Item>
                            );
                        })}
                    </Carousel>
                </div>
            </div>
        )
    }
}

export default OfferBanner