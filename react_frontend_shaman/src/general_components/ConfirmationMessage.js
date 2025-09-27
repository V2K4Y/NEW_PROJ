import { Modal } from "react-bootstrap";
import { useTranslation } from "react-i18next";

const ConfirmationMessage = ({ show, onConfirm, onClose }) => {
    const { t } = useTranslation();
    return (
        <Modal show={show} centered>
            <Modal.Body style={{ textAlign: "center" }}>
                <div style={{ fontSize: '12px' }}>{t("courses.sidebar.logout_confirmation_text")}</div>
                <div style={{ marginTop: '15px' }}>
                    <button type="button" className="btn" onClick={onClose} style={{ width: "80px", marginRight: "10px", padding: '4px 10px', backgroundColor: "transparent", color: "#455061", border: "1px solid #455061", }}>{t("courses.sidebar.not_confirm")}</button>
                    <button type="button" className="btn" onClick={onConfirm} style={{ width: "80px", backgroundColor: "#455061",padding: '4px 10px', borderColor: "#455061", color: "#fff"}}>{t("courses.sidebar.logout")}</button>
                </div>
            </Modal.Body>
        </Modal>
    )
}

export default ConfirmationMessage;
