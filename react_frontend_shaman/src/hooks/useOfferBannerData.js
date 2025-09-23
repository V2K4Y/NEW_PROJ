import { useEffect, useState } from "react";
import { BASE_URL, egAPICall } from "../Constant";

const useOfferBannerData = ({ l2_id }) => {
    const [offer_banner_data, setOfferBannerData] = useState([]);
    const [iframe_url_cart_page, setIframeUrlCartPage] = useState("");

    const generateOfferUrlAndOpenModal = (ts_pack_id, book_pack_id, pi_pack_id, coupon_code) => {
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
        setIframeUrlCartPage(url)
    };

    const openBrandingOfferUrl = (target_url) => {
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

    useEffect(() => {
        if (!l2_id) return;

        const fetchOfferBannerData = async () => {
            let opt_req_parameters = {
                data: {
                    'exam_id': l2_id,
                    'level': '2'
                },
                method: 'POST'
            }
            let url = '/api/v2/android/single_app_offers';
            let resp = await egAPICall(url, null, null, opt_req_parameters, null, true, false);
            if (resp.status) {
                setOfferBannerData(resp.result.data);
            }
        };

        fetchOfferBannerData();
    }, [l2_id]);

    return {
        offer_banner_data,
        iframe_url_cart_page,
        setIframeUrlCartPage,
        generateOfferUrlAndOpenModal,
        openBrandingOfferUrl
    }
};

export default useOfferBannerData;
