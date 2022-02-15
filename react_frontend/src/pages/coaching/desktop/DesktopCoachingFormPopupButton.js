import React, { useState } from 'react'
import Modal from 'react-bootstrap/Modal'
import DesktopCoachingFormPopup from './DesktopCoachingFormPopup'

function DesktopCoachingFormPopupButton(props) {
    const [show, setShow] = useState(false);

    function handleShow() {
        setShow(true);
    }
    return (
        <div>
            <div className="me-2" onClick={() => handleShow()}>
                <div className={props.button_style_css} style={{ borderRadius: props.button_border_radius}}>{props.button_text}</div>
            </div>
            <Modal show={show} fullscreen={true} onHide={() => setShow(false)}>
                <Modal.Header closeButton>
                </Modal.Header>
                <Modal.Body><DesktopCoachingFormPopup /></Modal.Body>
            </Modal>
        </div>
    )
}

DesktopCoachingFormPopupButton.defaultProps = {
    button_style_css: "desktop_cards_get_started_text",
    button_text: "Get Started",
    button_border_radius: "8px"
}

export default DesktopCoachingFormPopupButton
