import { useState } from 'react'
import Modal from 'react-bootstrap/Modal'
import DesktopCoachingForm from './DesktopCoachingForm'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function DesktopCoachingFormPopupButton(props) {
    const [show, setShow] = useState(false);

    function handleShow() {
        setShow(true);
    }
    return (
        <div calssName="row">
            <div className="col-12">
                <div onClick={() => handleShow()}>
                    <div className={props.button_style_css} style={{ borderRadius: props.button_border_radius }}>{props.button_text}</div>
                </div>
                <Modal show={show} fullscreen={true} onHide={() => setShow(false)}>
                    <Modal.Header closeButton>
                        <img
                            src={images[props.logo].default}
                            width="8%"
                            height="auto"
                            className="d-inline-block align-top modal_logo"
                            alt="logo"
                        />
                    </Modal.Header>
                    <Modal.Body><DesktopCoachingForm /></Modal.Body>
                </Modal>
            </div>

        </div>
    )
}

DesktopCoachingFormPopupButton.defaultProps = {
    button_style_css: "desktop_cards_get_started_text",
    button_text: "Get Started",
    button_border_radius: "8px",
    logo: "logo_institute.png"
}

export default DesktopCoachingFormPopupButton
