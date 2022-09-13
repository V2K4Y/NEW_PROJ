import { Component, createRef } from 'react';
import styles from './cart_page.module.css';
import { Modal } from 'react-bootstrap';
import { MdArrowBackIosNew } from "react-icons/md";

export class CartPage extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false,
            hide_confirm_page_header: false
        }
        this.iframe_component = createRef();
    }

    cartPageToggleModal() {
        this.setState({
            show: !this.state.show,
        }, () => {
            if (this.state.show) {
                // Add the event listener to iframe
                let event_method = this.iframe_component.current.addEventListener ? "addEventListener" : "attachEvent";
                let eventer = this.iframe_component.current[event_method];
                let message_event = event_method === "attachEvent" ? "onmessage" : "message";
                eventer(message_event, (e) => {
                    if (e.data.if_action === 'open_l2_home_page') {
                        // closing offer banner modal  the modal
                        this.cartPageToggleModal();
                        this.setState({
                            hide_confirm_page_header: false
                        });
                    }
                    if (e.data.if_action === 'payment_modal_open') {
                        this.setState({ hide_confirm_page_header: true });
                    }
                    if (e.data.if_action === 'payment_modal_closed') {
                        this.setState({ hide_confirm_page_header: false });
                    }
                });
            }
        });
    }

    render() {
        return (
            <>
                {!this.props.cart_page_iframe_url
                    ? null
                    :
                        <Modal show={this.state.show} fullscreen={true} onHide={() => this.cartPageToggleModal}>
                            <Modal.Header style={{ display: this.state.hide_confirm_page_header ? 'none' : 'block' }} className={styles.modal_header}><MdArrowBackIosNew className={styles.back_arrow} onClick={() => this.cartPageToggleModal()}></MdArrowBackIosNew>Confirm Purchase</Modal.Header>
                            <Modal.Body style={{ padding: "0" }}>
                                <iframe ref={this.iframe_component} src={this.props.cart_page_iframe_url} title="iframe" style={{ display: "block", width: "100%", height: "100vh" }} />
                            </Modal.Body>
                        </Modal>
                }
            </>
        )
    }
}

export default CartPage