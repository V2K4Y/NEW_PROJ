import { Component, createRef } from 'react';
import { custom_modal_styles, getIframeEventHandler, isPWAApp, randString } from '../../../Constant';
import { Modal } from 'react-bootstrap';
import { Loader } from '../../../general_components/loader/Loader';

export default class PWAJoinLiveClassModal extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_loader: true
        }
        this.pwa_ref_modal_live_class = createRef();
        this.pwa_ref_iframe_live_class = createRef();
    }

    componentDidMount() {
        if (isPWAApp()) {
            // Set iframe event listener
            const ev_sign = randString(); this.pwa_ref_iframe_live_class.current.setAttribute('ev_sign', ev_sign);
            getIframeEventHandler(this.pwa_ref_modal_live_class, this.pwa_ref_iframe_live_class, ev_sign, async (e) => {
                if (e.data.if_action === 'pwa_joined_zoom_meeting') {
                    this.setState({ show_loader: false })
                } else if (e.data.if_action === 'pwa_live_class_meeting_ended') {
                    // Close the modal when the live class ends.
                    this.props.hideLiveClassModal();
                }
            });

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
        this.props.hideLiveClassModal();
        window.history.pushState(null, ''); // Prevents the browser from navigating back
    }

    render() {
        return (
            <>
                <Modal show={true} fullscreen={true} ref={this.pwa_ref_modal_live_class}>
                    {this.state.show_loader ? <Loader /> : null}
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        <iframe ref={this.pwa_ref_iframe_live_class} src={`${this.props.join_class_url}`} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                    </Modal.Body>
                </Modal>
            </>
        )
    }
}