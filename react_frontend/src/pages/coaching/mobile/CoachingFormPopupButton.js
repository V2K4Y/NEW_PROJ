import React, { useState } from 'react'
import Modal from 'react-bootstrap/Modal'
import './CoachingFormPopupButton.css'
import Logo from '../../../assets/logo.png'
import CoachingForm from './CoachingForm'

function CoachingFormPopupButton(props) {
    const [show, setShow] = useState(false);

    function handleShow() {
        setShow(true);
    }
    return (
        <div>
            <div className="me-2" onClick={() => handleShow()}>
                <div className={props.button_container_style_css}>
                    <div className={props.button_text_style_css}>{props.button_text}</div>
                </div>
            </div>
            <Modal show={show} fullscreen={true} onHide={() => setShow(false)}>
                <Modal.Header closeButton>
                    <img src={Logo} className="d-inline-block align-top form_modal_logo" alt="gibbon logo" />
                </Modal.Header>
                <Modal.Body>
                    <CoachingForm />
                </Modal.Body>
            </Modal>
        </div>

    )
}

CoachingFormPopupButton.defaultProps = {
    button_container_style_css: "mobile_coaching_demo_button",
    button_text_style_css: "mobile_coaching_button_content",
    button_text: "Book A Free Demo"
}

export default CoachingFormPopupButton

