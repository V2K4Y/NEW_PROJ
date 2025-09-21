import { Form, Modal } from "react-bootstrap"
import { apn_data, getAvailableLangauges, isAppUpdatedToLatestVersion } from "../../Constant"
import { useTranslation } from "react-i18next"
import LanguageSelector from "../LanguageSelector";
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import './L2Sidebar.css';
import useSettingsData from "../../hooks/useSettingsData";

const SettingsModal = ({ state, handlers }) => {
    const { t, i18n } = useTranslation();
    const available_languages = getAvailableLangauges();
    const show_available_languages = available_languages !== null && Object.entries(available_languages).length > 1;

    const {show_language_selector, apn_notification_status, setShowLanguageSelector, hideSettingsModal, notificationToggled, updateLanguage} = useSettingsData({ state, handlers });

    return (
        <>
            <Modal show={true} fullscreen={true}>
                <Modal.Header className="sidebar_modal_header">
                    <MdArrowBackIosNew className="sidebar_back_arrow" onClick={() => hideSettingsModal()}></MdArrowBackIosNew>
                    <span>{t('courses.sidebar.settings')}</span>
                </Modal.Header>
                <Modal.Body style={{ padding: "0", height: "100%" }}>
                    <div className='settings_modal'>
                        {isAppUpdatedToLatestVersion(6.9) && show_available_languages
                            ? <div className='d-flex justify-content-between align-items-center' style={{ margin: '20px', borderRadius: '8px', padding: '12px', backgroundColor: 'rgba(128, 128, 128, 0.07)' }} onClick={() => setShowLanguageSelector(true)}>
                                <div className='d-flex flex-column align-items-start' style={{ color: 'rgba(0, 0, 0, 0.59)', fontSize: '18px' }}>
                                    <div>{t('courses.sidebar.language')}</div>
                                    <div style={{ fontSize: '13px' }}>{t('courses.sidebar.current_lang')}: {available_languages[i18n.language]?.['name']}</div>
                                </div>
                                <div style={{ color: 'rgba(0, 0, 0, 0.59)', fontSize: '1.85em' }}>&#8250;</div>
                            </div>
                            : null
                        }
                        {apn_data.apn_device_token !== null && apn_data.apn_key_id !== null
                            ? <div className='d-flex justify-content-between' style={{ margin: '20px', borderRadius: '8px', padding: '12px', backgroundColor: 'rgba(128, 128, 128, 0.07)' }}>
                                <div className='d-flex align-items-center' style={{ color: 'rgba(0, 0, 0, 0.59)', fontSize: '18px' }}>{t('courses.sidebar.allow_notifications')}</div>
                                <Form><Form.Switch checked={apn_notification_status[0] && apn_notification_status[1]} onChange={() => notificationToggled()} /></Form>
                            </div>
                            : null
                        }
                    </div>
                </Modal.Body>
            </Modal>
            {show_language_selector
                ? <LanguageSelector setLanguageCallback={(lang_code, prev_lang_code) => updateLanguage(lang_code, prev_lang_code)} show_back_arrow={true} />
                : null
            }
        </>
    )
}

export default SettingsModal;