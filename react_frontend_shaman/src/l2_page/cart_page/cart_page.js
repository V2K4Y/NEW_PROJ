import { Component, createRef } from 'react';
import styles from './cart_page.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import { Loader } from '../../general_components/loader/Loader';
import { egAPICall, randString, BASE_URL } from '../../Constant';

export class CartPage extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_modal: false,
            alert_modal: {
                show: false,
                msg: ''
            },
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
                    } else if (e.data.if_action === 'razorpay_payment_modal_open') {
                        this.setState({ hide_header: true });
                    } else if (e.data.if_action === 'razorpay_payment_modal_closed') {
                        this.setState({ hide_header: false });
                    } else if (e.data.if_action === 'razorpay_payment_response_handler_called') {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_1') {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_1_error') {
                        this.setState({
                            show_loader: false,
                            alert_modal: {
                                show: true,
                                msg: e.data.if_data
                            }
                        });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_2') {
                        // Send message to iOS to initiate purchase
                        let msg_wv = {
                            'wv_action': 'purchase_gibbon_package',
                            'wv_data': e.data.if_data.product_iap_reporting_id
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        // Also add a function to global scope which the iOS can call to update ReactJS about the in-app purchase status
                        window.inAppPurchaseCallback = (purchase_status) => {
                            if (this.ref_iframe.current !== null) {
                                // Send event to AngularJS, so that it can return the same data back. Unfortunately we had to write things this way
                                // in order to get control back inside ReactJS from Javascript.
                                let msg_child = {
                                    'if_action': 'apple_pay_purchase_status',
                                    'if_data': {
                                        'purchase_status': purchase_status,
                                        'txnid': e.data.if_data.txnid,
                                        'amount': e.data.if_data.amount
                                    }
                                }
                                this.ref_iframe.current.contentWindow.postMessage(msg_child, '*');
                            }
                        };
                    } else if (e.data.if_action === 'apple_pay_purchase_status') {
                        /*
                        Meaning of different "purchase_status":
                            0: Transaction waiting on SCA (Strong Customer Authentication) or approval from Ask to Buy
                            1: Successfull purchase
                            2: User cancelled the transaction in between
                            3: Unknown error
                        */
                        const purchase_status = e.data.if_data.purchase_status;
                        if (purchase_status === 0) {
                            // Pending logic to be written after more investigation
                        } else if (purchase_status === 1) {
                            // Update testseries server about successfull purchase
                            egAPICall('/payment/gateways/apple_inapp_postpayment', null, null, {
                                method: 'POST',
                                data: {
                                    'gateway_txnid': e.data.if_data.txnid,
                                    'amount': e.data.if_data.amount
                                }
                            }).then((resp) => {
                                if (resp.status) {
                                    // Navigate user to payment success
                                    this.setState({
                                        hide_header: true
                                    })
                                    this.ref_iframe.current.src = `${BASE_URL}/payment/success`;
                                } else {
                                    // Update error message in UI
                                    this.setState({
                                        show_loader: false,
                                        alert_modal: {
                                            show: true,
                                            msg: resp.msg
                                        }
                                    });
                                }
                            });
                        } else if (purchase_status === 2) {
                            // As its a user-cancelled case, we can directly hide the loader
                            this.setState({ show_loader: false });
                        } else if (purchase_status === 3) {
                            this.setState({
                                show_loader: false,
                                alert_modal: {
                                    show: true,
                                    msg: 'Unknown Inapp Purchase Error'
                                }
                            });
                        }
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
                        <Modal show={this.state.alert_modal.show} centered={true}>
                            <Modal.Body>{this.state.alert_modal.msg}</Modal.Body>
                            <Modal.Footer>
                                <button className={`btn btn-danger text-white`} onClick={() => { this.setState({ alert_modal: { show: false, msg: '' } }) }}>Ok</button>
                            </Modal.Footer>
                        </Modal>
                    </div>
                }
            </>
        )
    }
}

export default CartPage