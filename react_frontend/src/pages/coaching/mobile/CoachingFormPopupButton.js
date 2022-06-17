import { useState } from 'react'
import Modal from 'react-bootstrap/Modal'
import './CoachingFormPopupButton.css'
import Logo from '../../../assets/logo.jpg'
import CoachingForm from './CoachingForm'

function CoachingFormPopupButton(props) {
    const [show, setShow] = useState(false);

    function handleShow() {
        setShow(true);
    }
    return (
        <div className="row">
            <div className="col-12" onClick={() => handleShow()}>
                <div className="mobile_coaching_demo_button">
                    <div className="mobile_coaching_button_content">{props.button_text}</div>
                </div>
            </div>
            <div className="col-12">
                <Modal show={show} fullscreen={true} onHide={() => setShow(false)}>
                    <Modal.Header closeButton>
                        <img src={Logo} className="d-inline-block align-top form_modal_logo" alt="gibbon logo" />
                    </Modal.Header>
                    <Modal.Body>
                        <CoachingForm />
                    </Modal.Body>
                </Modal>
            </div>
        </div>

    )
}

CoachingFormPopupButton.defaultProps = {
    button_text: "Book A Free Demo"
}

export default CoachingFormPopupButton
