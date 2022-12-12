import { Component, createRef } from 'react';
import styles from './cart_page.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import { Loader } from '../../general_components/loader/Loader';
import { randString } from '../../Constant';

export class CartPage extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_modal: false,
            show_loader: false,
            hide_header: false
        }
        this.ref_iframe = createRef();
        this.ref_modal = createRef();
    }

    cartPageToggleModal() {
        this.setState({
            show_modal: !this.state.show_modal,
        }, () => {
            if (this.state.show_modal) {
                // Show loader as the modal is opened
                this.setState({ show_loader: true });
                // Add the event listener to iframe
                let event_method = this.ref_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.ref_iframe.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                const ev_sign = randString(); this.ref_iframe.current.setAttribute('ev_sign', ev_sign);
                eventer(message_event, (e) => {
                    // Listen to events only when its the top modal to prevent any side-effects
                    if (!this.ref_modal.current.isTopModal()) {
                        return;
                    }
                    // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
                    // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
                    if (ev_sign !== this.ref_iframe.current.getAttribute('ev_sign')) {
                        return;
                    }
                    if (e.data.if_action === 'cart_page_loaded') {
                        this.setState({
                            show_loader: false,
                            hide_header: false
                        });
                    } else if (e.data.if_action === 'payment_modal_open') {
                        this.setState({ hide_header: true });
                    } else if (e.data.if_action === 'payment_modal_closed') {
                        this.setState({ hide_header: false });
                    } else if (e.data.if_action === 'razorpay_payment_response_handler_called') {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === 'payment_success_page_loaded') {
                        this.setState({ show_loader: false });
                    } else if (e.data.if_action === 'show_bought_packages') {
                        // Refresh L2 page modal
                        this.props.refreshL2PageModal();
                        // Close the current modal
                        this.cartPageToggleModal();
                    }
                });
            }
        });
    }

    render() {
        return (
            <>
                {!this.props.iframe_url_cart_page
                    ? null
                    : <div>
                        <Modal ref={this.ref_modal} show={this.state.show_modal} fullscreen={true} onHide={() => this.cartPageToggleModal}>
                            {this.state.show_loader ? <Loader /> : null}
                            <Modal.Header style={{ display: this.state.hide_header ? 'none' : 'block' }} className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.cartPageToggleModal()}></MdArrowBackIosNew>Confirm Purchase</Modal.Header>
                            <Modal.Body style={{ padding: "0", height: "100%" }}>
                                <iframe ref={this.ref_iframe} src={this.props.iframe_url_cart_page} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                            </Modal.Body>
                        </Modal>
                    </div>
                }
            </>
        )
    }
}

export default CartPage