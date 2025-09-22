import styles from './Coi.module.css';
import { Card, Modal, Button } from 'react-bootstrap';
import { egAPICall, BASE_URL, getCourseOrExamKeyword } from '../Constant';
import AddMoreExamsScreen1 from '../add_more_exams1/AddMoreExamsScreen1'
import minus_icon from '../assests/minus_icon.jpg';
import CardImages from '../general_components/CardImage';
import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useState } from 'react';

const Coi = ({ toggleL2Modal, user_data, l2_id, toggleCoiModal }) => {
    const { t } = useTranslation();
    const [show, setShow] = useState(false);
    const [myprofile_data, setMyProfileData] = useState([]);
    const [toggle_add_more_exam, setToggleAddMoreExams] = useState(false);

    const openAddMoreExamsPage = useCallback((show_add_more_exams = true) => {
        setToggleAddMoreExams(show_add_more_exams);
        // When hiding add more exams page, hide coi modal as well
        if (!show_add_more_exams) toggleCoiModal();
    }, [toggleCoiModal])

    const openl2page = (l2_id, l2_name) => {
        toggleL2Modal(l2_id, l2_name, true);
        toggleCoiModal();
    }

    const removeCOI = async (event, l2_id) => {
        event.stopPropagation();
        let coi_ids = [], new_myprofile_data = [];
        for (let coi_ds of myprofile_data) {
            if (coi_ds[0] === l2_id) continue;
            coi_ids.push(coi_ds[0]);
            new_myprofile_data.push(coi_ds);
        }
        // As we have reversed the coi data after receiving, so reversed it again before sending to update coi.
        let opt_req_parameters = {
            data: JSON.stringify({ 'coi': coi_ids.reverse() }),
            method: 'POST'
        };
        let url = '/api/v2/get_update_coi?action=update_coi';
        await egAPICall(url, null, null, opt_req_parameters, null, true, true, 2);
        setMyProfileData(new_myprofile_data);
    }

    useEffect(() => {
        const toggleModal = () => {
            if (user_data.email === null) {
                // If user not logged in, then open the exam selection screen
                openAddMoreExamsPage();
                return;
            }
            setShow((prev) => {
                const new_show = !prev;

                if (new_show) {
                    let url = "/api/v2/userprofile?action=myaccount";
                    let callback = (eg_this, resp) => {
                        // Reversing data so that newly added courses appear first
                        let coi = resp.result.data.coi.reverse();
                        if (coi.length === 0) {
                            // Open exam selection screen if coi array is empty
                            openAddMoreExamsPage();
                            // Call 'toggleModal' so that show state will become false, else if user goes back from exam selection screen, then empty COI page will get opened
                            toggleModal();
                            return;
                        }
                        // If active L2 not at first position, bring it to first
                        if (coi[0][0] !== l2_id) {
                            const current_l2_index = coi.map(a => a[0]).indexOf(l2_id);
                            if (current_l2_index !== -1) {
                                const deleted_item = coi.splice(current_l2_index, 1)[0];
                                coi.unshift(deleted_item);
                            }
                        }
                        setMyProfileData(coi);
                    }
                    egAPICall(url, callback, null, {}, null, true, true, 2);
                }
                return new_show;
            });
        }

        toggleModal();
    }, [l2_id, user_data.email, openAddMoreExamsPage])

    return (
        <div className="row">
            <div className="col-12">
                <Modal show={show} fullscreen={true}>
                    <Modal.Header className={styles.coi_modal_header} closeButton onClick={() => toggleCoiModal()}>{t('courses.coi.header')}</Modal.Header>
                    <Modal.Body className={styles.modal_margin_bottom}>
                        <div className='row'>
                            {myprofile_data.map((data, idx) => {
                                return (
                                    <div className={`col-md-6 col-sm-6 ${idx % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={`coi_${idx}`}>
                                        <Card className={styles.coi_data_cards} onClick={() => openl2page(data[0], data[1])} style={{ border: data[0] !== l2_id ? '0px' : '1px solid  rgb(228, 29, 29)' }}>
                                            <Card.Body>
                                                <div className="row m-0">
                                                    <div className={`col-2 m-auto ${styles.coi_data_cards_img_container}`}>
                                                        <CardImages image_src={`${BASE_URL}${data[3]}`} />
                                                    </div>
                                                    <div className="col-10 d-flex align-items-center p-0 justify-content-between">
                                                        <span className={styles.coi_data_cards_examname}>{data[1]}</span>
                                                        {data[0] !== l2_id ?
                                                            <img style={{ width: '14.5px', height: '14.5px' }} onClick={(e) => removeCOI(e, data[0])} src={minus_icon} alt='remove-img'></img>
                                                            : null
                                                        }
                                                    </div>
                                                </div>
                                            </Card.Body>
                                        </Card>
                                    </div>
                                );
                            })}
                        </div>
                    </Modal.Body>
                    <div className={`d-flex justify-content-center ${styles.add_more_exams_button_bottom_nav}`}>
                        <Button className={styles.add_more_exams_button} onClick={() => openAddMoreExamsPage()} >+ {t('courses.coi.add_more_exam_button')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)}</Button>
                    </div>
                </Modal>
                { toggle_add_more_exam
                    ?  <AddMoreExamsScreen1 toggleL2Modal={toggleL2Modal} toggleCoiModal={myprofile_data.length ? toggleCoiModal : null } show_back_arrow={true} user_data={user_data} hideAddMoreExams={() => openAddMoreExamsPage(false)}></AddMoreExamsScreen1>
                    : null
                }
            </div>
        </div>
    )
}


export default Coi










