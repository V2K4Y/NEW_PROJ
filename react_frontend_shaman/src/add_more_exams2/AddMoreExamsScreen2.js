import styles from './AddMoreExamsScreen2.module.css';
import { Modal, Accordion } from 'react-bootstrap';
import { BASE_URL, getCourseOrExamKeyword } from '../Constant';
import accordion_loader from '../general_components/loader/iPhone_loading.gif';
import CardImages from '../general_components/CardImage';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import { useTranslation } from 'react-i18next';
import useAddMoreExamScreen2Data from '../hooks/useAddMoreExamScreen2Data';

const AddMoreExamsScreen2 = ({ prop_l0_name, prop_l1_data_get_url, openL2PageCommonScreen1Screen2,resetAddMoreExam2Modal }) => {

    const {t, i18n} = useTranslation()

    const {
        selected_l2_name,
        selected_l2_id,
        l1_ds_array,
        l0_name,
        show_accordion_loader,
        active_accordion_idx,
        toggleL2Exams,
        openl2page,
        getL2DetailsFromL1Id
    } = useAddMoreExamScreen2Data({ prop_l0_name, prop_l1_data_get_url, openL2PageCommonScreen1Screen2,resetAddMoreExam2Modal });

    return (
        <div className="row">
            <div className="col-12">
                <Modal show={true} fullscreen={true}>
                    <Modal.Header className={styles.l1_modal_header}><MdArrowBackIosNew className={styles.back_arrow_l1} onClick={() => resetAddMoreExam2Modal()}></MdArrowBackIosNew>{l0_name}</Modal.Header>
                    <Modal.Body className={styles.l1_modal_body}>
                        <Accordion alwaysOpen style={{ marginBottom: '3.1em' }}>
                            {l1_ds_array.map((data_l1, idx_l1) => {
                                return (
                                    <Accordion.Item className={styles.details_pannel} eventKey={`${idx_l1}`} key={`l1_exams${idx_l1}`}>
                                        <Accordion.Header onClick={() => getL2DetailsFromL1Id(idx_l1)} className={`${styles.l1_cards} ${i18n.language === 'ar' ? styles.rtl_styles : styles.ltr_styles}`}  >{data_l1.name}</Accordion.Header>
                                        <Accordion.Body className={styles.pannel_body}>
                                            {show_accordion_loader && active_accordion_idx === idx_l1
                                                ? <img src={accordion_loader} alt='img-loader' style={{ display: 'block', margin: 'auto', width: '30px' }}></img>
                                                : <div className='row'>
                                                    {l1_ds_array[idx_l1].L2.map((data_l2, idx_l2) => {
                                                        return (
                                                            <div className='col-md-6 col-sm-6' key={`l2_exams${idx_l2}`}>
                                                                <div onClick={() => toggleL2Exams(parseInt(data_l2[1].split('/')[2]), data_l2[0])}>
                                                                    <div>
                                                                        <div className="row m-0" style={{ paddingTop: idx_l2 === 0 ? '0px' : '10px', paddingBottom: idx_l2 === l1_ds_array[idx_l1].L2.length - 1 ? '0px' : '10px', borderBottom: idx_l2 === l1_ds_array[idx_l1].L2.length - 1 ? '' : '1px solid rgba(128, 128, 128, 0.13)' }}>
                                                                            <div className={`col-2 m-auto ${styles.l2_data_cards_img_container}`} style={{ border: selected_l2_id === parseInt(data_l2[1].split('/')[2]) ? '1px solid red' : '1px solid #897c7c' }}>
                                                                                <CardImages image_src={`${BASE_URL}${data_l2[3]}`} />
                                                                            </div>
                                                                            <div className="col-10 d-flex align-items-center">
                                                                                <div className={styles.l2_data_cards_examname} style={{ fontWeight: selected_l2_id === parseInt(data_l2[1].split('/')[2]) ? 'bold' : '' }}>{data_l2[0]}</div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )
                                                })}
                                                </div>
                                            }
                                        </Accordion.Body>
                                    </Accordion.Item>
                                )
                            })}
                        </Accordion>
                    </Modal.Body>
                    <div className={`d-flex justify-content-center ${styles.add_more_exams_button_bottom_nav}`}>
                        <button className={`d-block ${styles.add_more_examsl0_button}`} style = {selected_l2_id ? {backgroundColor: "rgb(228, 29, 29)", color: "white", border: "none", fontWeight: "600"} : {}} onClick={() => openl2page()}>
                            {selected_l2_id 
                                ? `${t('courses.add_more_exams.select_button.after_selection')}` + selected_l2_name 
                                : `${t('courses.add_more_exams.select_button.select')} ${t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}`
                            }
                        </button>
                    </div>
                </Modal>
            </div>
        </div>
    )
}

export default AddMoreExamsScreen2