import { Component, createRef } from 'react';
import styles from './cart_page.module.css';
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { Loader } from '../../general_components/loader/Loader';
import { egAPICall, randString, BASE_URL, getIframeEventHandler, isAppUpdatedToLatestVersion, isIosMwebOpened, isAppOpenedByAppleUserLooseCheck, custom_modal_styles, isAppleUserLoggedInAsGuest } from '../../Constant';

export class CartPage extends Component {
    constructor(props) {
        super(props)

        this.state = {
            loader_text: null,
            show_modal: false,
            alert_modal: {
                show: false,
                msg: ''
            },
            show_loader: false,
            hide_header: false,
            show_cancel_button: false,
            show_modal_user_login_choice: false,
            show_guest_login_loader: false,
            is_hide_paytm_back_btn: false
        }
        this.ref_iframe = createRef();
        this.ref_modal = createRef();
        this.iframe_url_cart_page = null;
    }

    closeLoader() {
        // We created a separate function to hide loader in order to prevent repeating the logic to reset the state of "loader_text", when we are closing the loader.
        this.setState({
            show_loader: false,
            loader_text: null,
            is_hide_paytm_back_btn: false
        });
    }

    cartPageToggleModal(open_login_modal = false, proceed_purchase_without_login = false) {
        this.setState({
            show_modal: !this.state.show_modal,
        }, () => {
            if (this.state.show_modal) {
                this.iframe_url_cart_page = `${this.props.iframe_url_cart_page}&ios_version_code=${window.eg_new_app_build_version_check}`;
                // Send extra arguments if app is not live to decide whether user wants to login or not
                if (isAppOpenedByAppleUserLooseCheck()) {
                    this.iframe_url_cart_page += `&open_login_modal=${open_login_modal}&proceed_purchase_without_login=${proceed_purchase_without_login}`;
                }
                // Show loader as the modal is opened
                this.setState({ show_loader: true });
                // Add the event listener to iframe
                const ev_sign = randString(); this.ref_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(this.ref_modal, this.ref_iframe, ev_sign, (e) => {
                    if (['page_loaded', 'cart_page_loaded'].includes(e.data.if_action)) {
                        this.closeLoader();
                        this.setState({
                            hide_header: false,
                            show_guest_login_loader: false
                        });
                    } else if (e.data.if_action === 'razorpay_payment_modal_open') {
                        this.setState({ hide_header: true });
                    } else if (e.data.if_action === 'razorpay_payment_modal_closed') {
                        this.setState({ hide_header: false });
                    } else if (e.data.if_action === 'razorpay_payment_response_handler_called') {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === 'paytm_case_iframe') {
                        this.setState({ is_hide_paytm_back_btn: true });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_1') {
                        this.setState({
                            show_loader: true,
                            loader_text: this.props.translate('courses.cart_page.loader_texts.gather_product_details')
                        });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_1_error') {
                        this.closeLoader();
                        this.setState({
                            alert_modal: {
                                show: true,
                                msg: e.data.if_data
                            }
                        });
                    } else if (e.data.if_action === 'apple_pay_button_clicked_step_2') {
                        this.setState({ loader_text: this.props.translate('courses.cart_page.loader_texts.initiate_purchase') });
                        // Send message to iOS to initiate purchase
                        let msg_wv = {
                            'wv_action': 'purchase_gibbon_package',
                            'wv_data': e.data.if_data.product_iap_reporting_id
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                        // Also add a function to global scope which the iOS can call to update ReactJS about the in-app purchase status
                        window.inAppPurchaseCallback = (purchase_status, transaction_details) => {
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
                                // In old iOS versions, "transaction_details" is not received from Swift. Hence we don't pass this key for such cases.
                                if (transaction_details) {
                                    if (typeof transaction_details !== 'string' && typeof transaction_details === 'object') {
                                        // Currently its not clear why "transaction_details" is becoming Object type, when Swift has actually passed it to be "String".
                                        // For this unknown case, we are explicitly doing type conversion when the receivd value in not String.
                                        // This is important because all values received from Swift directly gets passed in the POST request later and if we don't submit JSON as string, it creates issues in request.
                                        transaction_details = JSON.stringify(transaction_details);
                                    }
                                    msg_child['if_data']['transaction_details'] = transaction_details;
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
                          -10: Custom status code when no product is found on AppleStore as per the product id "product_iap_reporting_id"
                          -11: Custom status code when a successfull transaction is marked as finished
                          -12: Custom status code when a successfull transaction couldn't be marked as finished. As of now we have kept it just for the sake of architecture, and there wasn't any detected occurence.
                          -13: Transaction in Sandbox environment
                          */
                        const purchase_status = e.data.if_data.purchase_status;
                        if (purchase_status === 0) {
                            // Pending logic to be written after more investigation
                        } else if (purchase_status === 1) {
                            // Hiding the cancel button in case if it's visible before payement is captured.
                            this.setState({ loader_text: this.props.translate('courses.cart_page.loader_texts.server_validation'), show_cancel_button: false }, () => {
                                setTimeout(() => {
                                    // Update testseries server about successfull purchase
                                    let payload = {
                                        'gateway_txnid': e.data.if_data.txnid,
                                        'amount': e.data.if_data.amount
                                    }
                                    if (e.data.if_data.transaction_details) {
                                        payload['transaction_details'] = e.data.if_data.transaction_details;
                                    }
                                    // Hiding global loader for this API call otherwise it will overwrite the local loader and it's text.
                                    egAPICall('/payment/gateways/apple_inapp_postpayment', null, null, {
                                        method: 'POST',
                                        data: payload
                                    }, null, false).then((resp) => {
                                        if (resp.status) {
                                            this.setState({
                                                loader_text: this.props.translate('courses.cart_page.loader_texts.validation_successful'),
                                                hide_header: true
                                            });
                                            setTimeout(() => {
                                                // Send message to iOS to finalize the transaction
                                                let msg_wv = {
                                                    'wv_action': 'finish_transaction_of_last_purchase',
                                                    'wv_data': JSON.parse(e.data.if_data.transaction_details).originalTransactionId
                                                }
                                                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                                            }, 2400);
                                        } else {
                                            this.closeLoader();
                                            // Update error message in UI
                                            this.setState({
                                                alert_modal: {
                                                    show: true,
                                                    msg: resp.msg
                                                }
                                            });
                                        }
                                    });
                                }, 2400);
                            });
                        } else if (purchase_status === 2) {
                            if (isAppUpdatedToLatestVersion(6.2)) {
                                // To handle the case when transaction get cancelled on it's own.
                                this.setState({ 
                                    loader_text: this.props.translate('courses.cart_page.loader_texts.finish_or_cancel_trans'),
                                    show_cancel_button: true
                                });
                                return;
                            }
                            // As its a user-cancelled case, we can directly hide the loader
                            this.setState({ loader_text: this.props.translate('courses.cart_page.loader_texts.cancel_trans') }, () => {
                                // The importance of number 2400 is that, its 3 times the value of animation duration set inside loader, and gives enough time for the user to read the message.
                                // We didn't go with 2 times the value, because it seemed quite less in terms of user experience.
                                setTimeout(() => {
                                    this.closeLoader();
                                }, 2400);
                            });
                        } else if (purchase_status === 3) {
                            this.closeLoader();
                            this.setState({
                                alert_modal: {
                                    show: true,
                                    msg: 'Unknown Inapp Purchase Error'
                                }
                            });
                        } else if (purchase_status === -10) {
                            this.closeLoader();
                            this.setState({
                                alert_modal: {
                                    show: true,
                                    // We have used here the same error message as shown in XCode
                                    msg: 'Did not receive any products or error for products request.'
                                }
                            });
                        } else if ([-11, -12].includes(purchase_status)) {
                            /*
                            Currently we are considering this a success case as well, because by the time flow comes here,
                            we have received the payment from customer, and also delivered the product from our server to the customer.
                            Therefore, due to lack of analytical data, we are making decision in favor of the customer.

                            The importance of number 2400 is that, its 3 times the value of animation duration set inside loader, and gives enough time for the user to read the message.
                            We didn't go with 2 times the value, because it seemed quite less in terms of user experience.
                            */
                            this.setState({ loader_text: this.props.translate('courses.cart_page.loader_texts.finalising_trans') });
                            setTimeout(() => {
                                this.ref_iframe.current.src = `${BASE_URL}/payment/success`;
                            }, 2400);
                        } else if (purchase_status === -13) {
                            this.closeLoader();
                            this.setState({
                                alert_modal: {
                                    show: true,
                                    msg: "Payment is successfully validated on server against the test environment. But the package will remain locked as unlocking require actual transaction in our live database."
                                }
                            });
                        }
                    } else if (e.data.if_action === 'payment_success_page_loaded') {
                        this.closeLoader();
                    } else if (e.data.if_action === 'show_bought_packages') {
                        // Called after payment is successfull
                        this.props.paymentSuccessCallback();
                        // Close the current modal
                        this.cartPageToggleModal();
                    }else if (['open_l2_page', 'checkout_button_clicked'].includes(e.data.if_action)) {
                        this.setState({ show_loader: true });
                    } else if (e.data.if_action === 'ask_user_for_login_or_proceed_as_guest') {
                        // Show optional login modal
                        this.setState({ show_modal_user_login_choice: true }, () => {
                            // Hide cart page modal
                            this.setState({show_modal: false});
                        });
                    }
                });
            } else {
                // This case occurs on app when user navigates directly to cart page from homepage banner and then attempts to return to the previous page
                if (!isIosMwebOpened() && this.props.mweb_page === 'cart_page') {
                    window.redirectToPassedURLOrOpenL2AsPerCOICookie(null, true);
                }
                if (this.props.resetCartPageModalState) this.props.resetCartPageModalState();
            }
        });
    }

    hideLoaderAndCancelButton() {
        this.closeLoader();
        this.setState({ show_cancel_button: false });
    }

    async handleClickForPurchase(is_opted_for_login = true) {
        const hideChooseLoginModalAndOpenCartPageModal = (open_login_modal = false, proceed_purchase_without_login = false) => {
            this.cartPageToggleModal(open_login_modal, proceed_purchase_without_login);
            this.setState({ show_modal_user_login_choice: false });
        }

        // These cases are applied only for the time being app is not live
        if (is_opted_for_login) {
            if (isAppleUserLoggedInAsGuest()) {
                // We will first logout the apple user, if already logged in as a guest earlier and opted for genuine login before purchase
                this.setState({ show_guest_login_loader: true });
                await egAPICall(`/logout`, null, null, {}, null, false, false);
            }
            hideChooseLoginModalAndOpenCartPageModal(true);
        } else {
            // If opted for non-logged in purchase, the user will be internally logged in as a guest to maintain the current flow. The cart page will open for purchase, but the user will remain unaware of being logged in.
            this.setState({ show_guest_login_loader: true }, () => {
                window.getDeviceIdAndBundleId = (device_verifcation_id, bundle_id) => {
                    // Make the user logged in using device verification id and bundle id.
                    let url = '/api/v1/auth/otp_login_signup';
                    let opt_req_parameters = {
                        data: {
                            'action': 'without_otp',
                            'name': "Guest User",
                            'email': `${device_verifcation_id}@${bundle_id}.appleios.com`,
                        },
                        method: 'POST'
                    }
                    egAPICall(url, (eg_this, resp) => {
                        if (resp.status) {
                            localStorage.setItem('is_guest_login_for_apple', true);
                        }
                        // Hide the current modal and open the cart page.
                        hideChooseLoginModalAndOpenCartPageModal(false, true);
                    }, this, opt_req_parameters, null, false);
                }
    
                // send message to Swift to get device verification id and bundle id.
                let msg_wv = {
                    wv_action: "get_device_verification_id_and_bundle_id"
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            });
        }
    }

    componentDidMount() {
        this.cartPageToggleModal();
    }

    render() {
        return (
            <>
                {!this.props.iframe_url_cart_page
                    ? null
                    : <div>
                        <Modal ref={this.ref_modal} show={this.state.show_modal} fullscreen={true} onHide={() => this.cartPageToggleModal}>
                            {this.state.show_loader ? <Loader loader_text={this.state.loader_text} hideLoaderAndCancelButton={this.state.show_cancel_button ? () => this.hideLoaderAndCancelButton() : null}/> : null}
                            <Modal.Header style={{ display: this.state.hide_header ? 'none' : 'block' }} className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.cartPageToggleModal()}></MdArrowBackIosNew>{this.props.translate('courses.cart_page.confirm_purchase')}</Modal.Header>
                            <Modal.Body style={{ padding: "0", height: "100%" }}>
                                <iframe ref={this.ref_iframe} src={this.iframe_url_cart_page} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                                {/* Overlay to hide header/back button of paytm UI */}
                                {this.state.is_hide_paytm_back_btn
                                    ? <div style={{ position: "absolute", top: 0, left: 0, height: "45px", width: "100%", background: "#f5f8fa", zIndex: 1990}} />
                                    : null
                                }
                            </Modal.Body>
                        </Modal>
                        <Modal show={this.state.alert_modal.show} centered={true}>
                            <Modal.Body>{this.state.alert_modal.msg}</Modal.Body>
                            <Modal.Footer>
                                <button className={`btn btn-danger text-white`} onClick={() => { this.setState({ alert_modal: { show: false, msg: '' } }) }}>Ok</button>
                            </Modal.Footer>
                        </Modal>
                        <Modal show={this.state.show_modal_user_login_choice} fullscreen={true}>
                            {this.state.show_guest_login_loader ? <Loader/> : null}
                            <Modal.Header className={`d-block ${styles.modal_header}`}>
                                <MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.setState({ show_modal_user_login_choice: false })} />
                                {this.props.translate('courses.cart_page.continue_option')}
                            </Modal.Header>
                            <Modal.Body style={custom_modal_styles.modal_body}>
                                <div className="d-flex flex-column align-items-center" style={{ padding: '1.4em' }}>
                                    <p className={styles.confirmation_text_msg}>
                                        {this.props.translate('courses.cart_page.confirmation_msg')}
                                    </p>
                                    <div className="d-flex flex-column align-items-start" style={{ gap: "1.5em" }}>
                                        {/* Option: Login */}
                                        <div className="d-flex flex-column p-3 border rounded" style={{ backgroundColor: "rgba(213, 245, 230, 0.19)" }}>
                                            <h5 className={styles.purchase_type_heading}>
                                                {this.props.translate('courses.cart_page.login_purchase')}
                                                <span style={{ fontSize: '0.65em', marginLeft: '0.4em', fontStyle: 'italic' }}>({this.props.translate('courses.cart_page.recommended')})</span>
                                            </h5>
                                            <ul className={styles.purchase_option_list}>
                                                {this.props.translate("courses.cart_page.login_purchases_info", { returnObjects: true }).map((item, index) => (
                                                    <li key={index}>{item}</li>
                                                ))}
                                            </ul>
                                            <button className="btn btn-success align-self-center" onClick={() => this.handleClickForPurchase()}>{this.props.translate('courses.cart_page.login_purchase')}</button>
                                        </div>
                                        {/* Option: Guest Purchase */}
                                        <div className="d-flex flex-column p-3 border rounded" style={{ backgroundColor: "rgba(199, 221, 252, 0.19)" }}>
                                            <h5 className={styles.purchase_type_heading}>{this.props.translate('courses.cart_page.guest_purchase')}</h5>
                                            <ul className={styles.purchase_option_list}>
                                                {this.props.translate("courses.cart_page.guest_purchase_info", { returnObjects: true }).map((item, index) => (
                                                    <li key={index}>{item}</li>
                                                ))}
                                            </ul>
                                            <button className="btn btn-primary align-self-center" onClick={() => this.handleClickForPurchase(false)}>{this.props.translate('courses.cart_page.guest_purchase')}</button>
                                        </div>
                                    </div>
                                </div>
                            </Modal.Body>
                        </Modal>
                    </div>
                }
            </>
        )
    }
}

export default CartPage