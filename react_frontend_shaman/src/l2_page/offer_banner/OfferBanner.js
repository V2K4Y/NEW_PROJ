import { Component, createRef } from 'react';
import { Carousel } from 'react-bootstrap';
import styles from './OfferBanner.module.css';
import { BASE_URL, banner_styles } from '../../Constant';
import CartPage from '../cart_page/cart_page';
export class OfferBanner extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false,
            iframe_url_cart_page: ""
        }
        this.ref_cart_page = createRef();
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

        // Update the state "iframe_url_cart_page". This will also result in opening the cart page modal.
        this.setState({ iframe_url_cart_page: url }, () => {
            this.ref_cart_page.current.cartPageToggleModal();
        });
    };

    openBrandingOfferUrl(target_url) {
        if (target_url.trim() === '') {
            // If url is empty, then will return and will not send any message to swift as empty url crashes the app.
            return;
        }
        if (target_url.includes(BASE_URL)) {
            // If url contains the BASE_URL, thn we will handle that URL using below function.
            window.redirectToPassedURLOrOpenL2AsPerCOICookie(target_url, false, true);
            return;
        }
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

    render() {
        return (
            <div className="row">
                <div className="col-12" style={{  minHeight: '181px'}}>
                    <Carousel indicators={true} interval={3000} controls={false}>
                        {this.props.offer_banner_data.map((data, idx_banner) => {
                            return (
                                <Carousel.Item className={styles.offer_banner_img_container} key={`offer_img${idx_banner}`}>
                                    <div className={styles.img_container} style={{...banner_styles, display: data[1] === 1 ? 'flex' : 'none', width: '100%'}} onClick={() => { this.openBrandingOfferUrl(`${JSON.parse(data[0]).target_url}`) }}>
                                        <img className={styles.bleed_blur_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                        <img className={styles.main_image_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                    </div>
                                    <div className={styles.img_container} style={{...banner_styles, display: data[1] === 2 ? 'flex' : 'none', width: '100%'}} onClick={() => { this.generateOfferUrlAndOpenModal(data[2], data[3], data[4], JSON.parse(data[0]).coupon_code) }}>
                                        <img className={styles.main_image_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                        <img className={styles.bleed_blur_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                    </div>
                                </Carousel.Item>
                            );
                        })}
                    </Carousel>
                    {this.state.iframe_url_cart_page ? <CartPage translate={this.props.translate} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.props.paymentSuccessCallback} /> : null}
                </div>
            </div>
        )
    }
}

export default OfferBanner