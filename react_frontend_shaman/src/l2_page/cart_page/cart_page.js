import { Component, createRef } from 'react';
import styles from './cart_page.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";
import { Loader } from '../../general_components/loader/Loader';

export class CartPage extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_modal: false,
            show_loader: false,
            hide_header: false
        }
        this.iframe_component = createRef();
    }

    cartPageToggleModal() {
        this.setState({
            show_modal: !this.state.show_modal,
        }, () => {
            if (this.state.show_modal) {
                // Show loader as the modal is opened
                this.setState({ show_loader: true });
                // Add the event listener to iframe
                let event_method = this.iframe_component.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.iframe_component.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                eventer(message_event, (e) => {
                    if (e.data.if_action === 'cart_page_loaded') {
                        this.setState({ show_loader: false });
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
                        <Modal show={this.state.show_modal} fullscreen={true} onHide={() => this.cartPageToggleModal}>
                            {this.state.show_loader ? <Loader/> : null}
                            <Modal.Header style={{ display: this.state.hide_header ? 'none' : 'block' }} className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.cartPageToggleModal()}></MdArrowBackIosNew>Confirm Purchase</Modal.Header>
                            <Modal.Body style={{ padding: "0", height: "100%" }}>
                                <iframe ref={this.iframe_component} src={this.props.iframe_url_cart_page} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} />
                            </Modal.Body>
                        </Modal>
                    </div>
                }
            </>
        )
    }
}

export default CartPage