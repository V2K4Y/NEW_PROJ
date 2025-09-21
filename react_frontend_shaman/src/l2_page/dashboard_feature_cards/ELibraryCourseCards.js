import { useRef, useState } from 'react';
import styles from './ELibraryCourseCards.module.css';
import pdfIcon from './assets/pdf_icon.svg'
import CardImages from '../../general_components/CardImage.js';
import { BASE_URL, overflow_multiline_text_style } from '../../Constant';
import ShowParentOrListScreenModal from '../../general_components/ShowParentOrListScreen.js';
import { useTranslation } from 'react-i18next';

const ELibraryCourseCards = ({ state, handlers }) => {

    const { t, i18n } = useTranslation();
    const [show_next_modal, setShowNextModal] = useState(false);
    const elibrary_course_id_ref = useRef(null);
    const {l2_id, elibrary_courses_data, elibrary_course_api_response} = state;
    const {paymentSuccessCallback, updateELibraryCourseDataInState} = handlers;

    const toggleNextModal = (elibrary_course_id) => {
        // Avoid api call if same elibrary course opened twice consecutively
        if (elibrary_course_id_ref.current === elibrary_course_id) {
            setShowNextModal(true);
            return;
        }
        elibrary_course_id_ref.current = elibrary_course_id;
        updateELibraryCourseDataInState(elibrary_course_id, () => {
            setShowNextModal(true);
        });
    }

    return (
        <>
            {elibrary_courses_data !== null
                ? <div className='mb-3'>
                    <div className='row'>
                        <div className='col-12'>
                            <div className={styles.course_heading}>{t('courses.elibrary.title')}</div>
                            <div className={styles.course_sub_heading}>{t('courses.elibrary.sub_title')}</div>
                        </div>
                    </div>
                    <div className={`row ${styles.ebook_cards_container}`} style={{ minHeight: '170px' }}>
                        {elibrary_courses_data.map((data) => {
                            return (
                                <div className={`col-5 col-sm-4 col-md-3 d-flex align-items-stretch p-1`} key={data[0]} onClick={() => toggleNextModal(data[0])}>
                                    <div className={`d-flex align-items-center w-100  ${styles.ebook_bg_image}`}>
                                        <div className='row h-100' style={{ width: '90%' }}>
                                            <div className={`col-12 d-flex flex-column align-items-center h-100 ${styles.card_data_container}`}>
                                                <div className={`text-center ${styles.card_banner_conatiner}`}>
                                                    <CardImages image_src={`${BASE_URL}${data[2]}`} />
                                                </div>
                                                <div className='d-flex align-items-center justify-content-center' style={{ minHeight: '40px', margin: '12px 3px 0' }}>
                                                    <div className={styles.ebook_course_name} style={overflow_multiline_text_style}>{data[1]}</div>
                                                </div>
                                                <div className={`${styles.total_pdfs} d-flex align-items-center justify-content-center`}>
                                                    <img className={styles.pdf_icon} src={pdfIcon} width={10} height={12} loading='lazy' alt="icon" />
                                                    <span className={styles.total_pdf_count}>{data[3]}</span>
                                                    <span className={styles.pdf_heading}>{data[3] > 1 ? t('courses.elibrary.pdfs') : t('courses.elibrary.pdf')}</span>
                                                </div>
                                                <div className={styles.view_course_btn}>{t('courses.common_btn_txt.view_course')}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
                : null
            }
            {show_next_modal
                ? <ShowParentOrListScreenModal translate={t} app_language={i18n.language} l2_id={l2_id} paymentSuccessCallback={paymentSuccessCallback} course_api_response={elibrary_course_api_response} hideModal={() => setShowNextModal(false)} />
                : null
            }
        </>
    )
}

export default ELibraryCourseCards;