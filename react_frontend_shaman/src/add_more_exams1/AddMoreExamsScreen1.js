import './AddMoreExamsScreen1.css';
import { Card, Modal } from 'react-bootstrap';
import { BASE_URL, getCourseOrExamKeyword } from '../Constant';
import { RiCheckboxCircleFill } from "react-icons/ri";
import { HiSearch } from "react-icons/hi";
import AddMoreExamsScreen2 from '../add_more_exams2/AddMoreExamsScreen2';
import SearchExams from '../search_exams/SearchExams';
import CardImages from '../general_components/CardImage';
import MdArrowBackIosNew from '../general_components/EGBackArrow';
import { useTranslation } from 'react-i18next';
import { useAddMoreExamScreen1Data } from '../hooks/useAddMoreExamScreen1Data';
import { useEffect, useRef, useState } from 'react';

const AddMoreExamsScreen1 = ({ toggleL2Modal, toggleCoiModal, show_back_arrow,  user_data, hideAddMoreExams, mweb_page, resetMwebPageState }) =>  {

    const {t} = useTranslation();
    const {
        all_exams_data,
        popular_exams_data,
        show_search_component,
        togglePopularAllExamTab,
        toggleL2PopularExams,
        openL2PageCommonScreen1Screen2,
        openL2Page,
        showHideSearchModal,
    } = useAddMoreExamScreen1Data({ toggleL2Modal, toggleCoiModal, hideAddMoreExams, user_data, resetMwebPageState });

    const [trigger_add_more_exam2_modal, setTriggerAddMoreExam2Modal] = useState(false);
    const ref_l0_name = useRef();
    const ref_l1_data_get_url = useRef();

    const openAddMoreExamsPage2 = (set_state= false, l0_name = null, l1_data_get_url = null) => {
        // Toggle the AddMoreExamsScreen2 modal by updating its trigger state
        setTriggerAddMoreExam2Modal(set_state);
        // Store l0_name and l1_data_get_url in refs for later access without re-rendering
        ref_l0_name.current = l0_name;
        ref_l1_data_get_url.current = l1_data_get_url;
    }

    useEffect(() => {
        if (mweb_page) {
            // Get path from current browser URL
            const path = window.location.pathname;
            // e.g. "/exams/defence-police/517"
            const match = path.match(/\/exams\/([^/]+)\/(\d+)$/);

            if (match) {
                const slug = match[1];
                const id = match[2];
                // Convert slug → Title Case
                const name = slug
                    .split("-")
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(" ");

                openAddMoreExamsPage2(true, name, `/api/v1/ecatalog/L1/${id}`);
            }
        }
    }, [mweb_page]);

    return (
        <div className="row">
            <div className="col-12">
                <Modal show={true} fullscreen={true}>
                    <Modal.Header className="add_more_exams_modal_header" onHide={() => hideAddMoreExams()}>
                        <div>
                            {show_back_arrow ? <MdArrowBackIosNew onClick={() => hideAddMoreExams()}></MdArrowBackIosNew> : null }
                            <span>{t('courses.add_more_exams.header')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)}</span>
                        </div>
                        <HiSearch style={{ width: '25px', height: '25px' }} onClick={() => showHideSearchModal(true)}/>
                    </Modal.Header>
                    <Modal.Body>
                        <div className="text-center">
                            <div className={`row ${popular_exams_data && popular_exams_data.length ?  '' : 'd-none'}`}>
                                <div className="col-6 mb-3 p-0 show_popular_exams_heading heading_active" onClick={() => togglePopularAllExamTab(true)}>{t('courses.add_more_exams.course_options.popular')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, true)}`)}</div>
                                <div className="col-6 mb-3 p-0 show_all_exam_category_heading" onClick={() => togglePopularAllExamTab(false)}>{t('courses.add_more_exams.course_options.all')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`)} {t('courses.add_more_exams.course_options.category')}</div>
                                <div className="choose_exams_nav_bottom_line mb-3"></div>
                            </div>
                            <div className="show_popular_exams" style={{ display: "block" }}>
                                <div className="row modal_margin_bottom">
                                    {popular_exams_data && popular_exams_data.map((data, idx) => {
                                        return (
                                            <div className="col-4 col-md-3 col-sm-3 d-flex align-items-stretch" key={`popular_exams${idx}`} style={{ padding: '0px 10px'}}>
                                                <Card className="w-100 choose_popular_exam_cards" onClick={() => toggleL2PopularExams(idx)}>
                                                    <RiCheckboxCircleFill id={`card_tick_${idx}`} className="card_tick" style={{ opacity: "0" }}></RiCheckboxCircleFill>
                                                    <div className="choose_exam_cards_content">
                                                        <div className="exam_cards_img_container">
                                                            <CardImages image_src={`${BASE_URL}${data.image}`} />
                                                        </div>
                                                        <div className="choose_popular_cards_exam_name" id={`choose_popular_cards_exam_name${idx}`}>{data.name}</div>
                                                    </div>
                                                </Card>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                            <div className="show_all_exam_category" style={{ display: "none" }}>
                                <div className="row modal_margin_bottom">
                                    {all_exams_data && all_exams_data.map((data, idx) => {
                                        return (
                                            <div className="col-4 col-md-3 col-sm-3" key={`all_exams${idx}`} style={{ padding: '0px 10px'}}>
                                                <Card className="w-100 choose_popular_exam_cards" onClick={() => openAddMoreExamsPage2(true, data.name, data.url)}>
                                                    <div className="choose_exam_cards_content" >
                                                        <div className="exam_cards_img_container">
                                                            <CardImages image_src={`${BASE_URL}${data.image_url}`} />
                                                        </div>
                                                        <div className="choose_popular_cards_exam_name">{data.name}</div>
                                                    </div>
                                                </Card>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </Modal.Body>
                    <div className="d-flex justify-content-center add_more_exams_button_bottom_nav" >
                        <button className="add_more_examsl0_button" onClick={() => openL2Page()} id="select_exam" style={{ display: "block" }} >{t('courses.add_more_exams.select_button.before_selection')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)}</button>
                    </div>
                    <div className="justify-content-center add_more_exams_button_bottom_nav all_exam_category_button" style={{ display: "none" }}>
                        <button className="d-block add_more_examsl0_button" >{t('courses.add_more_exams.select_button.select')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(false, false, true)}`)} {t('courses.add_more_exams.course_options.category')}</button>
                    </div>
                </Modal>
                {trigger_add_more_exam2_modal ? <AddMoreExamsScreen2 prop_l0_name={ref_l0_name.current} prop_l1_data_get_url={ref_l1_data_get_url.current} resetAddMoreExam2Modal={openAddMoreExamsPage2} openL2PageCommonScreen1Screen2={(l2_id, l2_name) => { openL2PageCommonScreen1Screen2(l2_id, l2_name) }}></AddMoreExamsScreen2> : null}
                {show_search_component
                    ? <SearchExams translate={t} showHideSearchModal={(is_show_search_component) => showHideSearchModal(is_show_search_component)} openL2PageCommonScreen1Screen2={(l2_id, l2_name) => { openL2PageCommonScreen1Screen2(l2_id, l2_name) }}/>
                    : null
                }
            </div>
        </div>
    )
}

export default AddMoreExamsScreen1