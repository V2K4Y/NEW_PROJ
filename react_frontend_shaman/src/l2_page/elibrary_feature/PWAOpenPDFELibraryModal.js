import { Component, createRef } from 'react';
import { Modal } from 'react-bootstrap';
import { custom_modal_styles, getIframeEventHandler, isPWAApp, randString } from '../../Constant';

export default class PWAOpenPDFELibraryModal extends Component {
    constructor(props) {
        super(props)
        this.state = {
            is_modal_open: true
        }
        this.pwa_ref_iframe_pdf_ebook = createRef();
        this.pwa_ref_modal_open_pdf = createRef();
    }

    componentDidMount() {
        if (isPWAApp()) {
            // Set iframe event listener
            const ev_sign = randString(); this.pwa_ref_iframe_pdf_ebook.current.setAttribute('ev_sign', ev_sign);
            getIframeEventHandler(this.pwa_ref_modal_open_pdf, this.pwa_ref_iframe_pdf_ebook, ev_sign, async (e) => {});

            // Push a state entry to detect the back button press without navigating
            window.history.pushState(null, '');
            // Add popstate event listener to close modal on back button press
            window.addEventListener('popstate', this.handleBackButton);
        }
    }

    componentWillUnmount() {
        window.removeEventListener('popstate', this.handleBackButton);
    }
    
    handleBackButton = (event) => {
        this.props.hidePWAOpenPDFModal();
        // Prevents the browser from navigating back
        window.history.pushState(null, '');
    };

    render() {
        return (
            <>
                <Modal show={true} fullscreen={true} ref={this.pwa_ref_modal_open_pdfF}>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        <iframe ref={this.pwa_ref_iframe_pdf_ebook} src={`${this.props.open_pdf_url_pwa}`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
            </>
        )
    }
}