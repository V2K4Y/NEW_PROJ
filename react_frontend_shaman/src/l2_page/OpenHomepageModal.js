import { Component, createRef } from 'react';
import { Modal } from 'react-bootstrap';
import { BASE_URL, custom_modal_styles, getIframeEventHandler, IS_HOMEPAGE_LOADED, randString } from '../Constant';
import HomepageShimmerLoader from '../general_components/loader/HomepageShimmerLoader';

export default class OpenHomepageModal extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_modal: true,
            show_shimmer_loader: true
        }
        this.ref_homepage_modal = createRef();
        this.ref_homepage_iframe = createRef();
    }

    pageChangeAction = () => {
        // To get the URL of the next page, we use a timeout. The 'pagehide' event is triggered when the browser hides the current page in the process of presenting a different page. The timeout ensures that by the time we access the URL, it reflects the new page's URL rather than the one being hidden.
        setTimeout(() => {
            // Set modal state to false
            this.setState({ show_modal: false }, () => {
                // Reset the mweb page state else when navigating to L2 page URL, it causes the L2Page component to unmount from the DOM
                if (this.props.resetMwebPageState) {
                    this.props.resetMwebPageState();
                }
                // Called global function to open the page based on URL
                window.redirectToPassedURLOrOpenL2AsPerCOICookie(this.ref_homepage_iframe.current.contentWindow.location.href);
            });
        }, 0);
    };

    attachPageChangeAction = () => {
        // Function to attach page change action on event 'pagehide'
        this.ref_homepage_iframe.current.contentWindow.onpagehide = this.pageChangeAction;
    };

    componentDidMount() {
        const ev_sign = randString(); this.ref_homepage_iframe.current.setAttribute('ev_sign', ev_sign);
        getIframeEventHandler(this.ref_homepage_modal, this.ref_homepage_iframe, ev_sign, (e) => {
            if (e.data.if_action === 'homepage_loaded') {
                this.setState({ show_shimmer_loader: false });
                // This tracks whether the homepage hasbeen laoded so that we can set the correct shimmer key value. Otherwise, if the user navigates from the homepage for the first time and the COI cookie is not set, the homepage shimmer appears instead of the L2 page shimmer.
                if (!IS_HOMEPAGE_LOADED.status) { 
                    IS_HOMEPAGE_LOADED.status = true;
                }
            } else if (e.data.if_action === 'open_url_outside_app') {
                // To handle URLs by opening it outside app which are of different domain as we are unable to acces the url of different domain inside iframe due to security errors
                let msg_wv = {
                    'wv_action': 'open_branding_offer_url',
                    'wv_data': e.data.if_data
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            }
        });
    }

    render() {
        return (
            <Modal show={this.state.show_modal} fullscreen={true} ref={this.ref_homepage_modal}>
                {this.state.show_shimmer_loader ? <HomepageShimmerLoader /> : null}
                <Modal.Body style={custom_modal_styles.modal_body}>
                    <iframe ref={this.ref_homepage_iframe} src={`${BASE_URL}?app_homepage=true`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} onLoad={() => this.attachPageChangeAction()}/>
                </Modal.Body>
            </Modal>
        )
    }
}