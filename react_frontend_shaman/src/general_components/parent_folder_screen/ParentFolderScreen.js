import { useCallback, useEffect, useMemo, useState } from 'react';
import { custom_modal_styles, getParamValueOrPathNameFromMwebURL, importAllImages, overflow_multiline_text_style } from '../../Constant';
import { Card, Modal } from 'react-bootstrap';
import styles from './ParentFolderScreen.module.css';
import video_arrow from '../../assests/video_arrow.svg';
import ELibraryListScreenBase from '../../l2_page/elibrary_feature/elibrary_list_section/ELibraryListScreenBase';
import VideosListScreenBase from '../../l2_page/video_course_feature/video_list_section/VideoListScreenBase';
import MdArrowBackIosNew from '../EGBackArrow';
import Search from '../Search/Search';
import { useTranslation } from 'react-i18next';

const images = importAllImages(require.context('./assets', false, /\.(gif|jpe?g|svg)$/));

const ParentFolderScreen = ({is_video_course, course_api_response, paymentSuccessCallback}) => {
    const processFolderData = useCallback(() => {
        const mapping_data = is_video_course ? course_api_response.folders_order : Object.entries(course_api_response.folder_details);
        // Process folder data for either video courses or eBooks
        return mapping_data.map((folder_data) => {
            const folder_ds = is_video_course ? [folder_data, course_api_response.folder_details[folder_data]] : folder_data;
            return { folder_ds };
        });
    }, [course_api_response.folders_order, course_api_response.folder_details, is_video_course])
console.log("parentfolder renders");
    const {t, i18n} = useTranslation();
    const [select_folder_ds, setSelectFolderDs] = useState(null);
    const [search_filter_data, setSearchFilterData] = useState(processFolderData());

    const data_index = is_video_course ? 6 : 3;
    const course_feature_ui_name = is_video_course ? t('courses.video_course.video') : t('courses.elibrary.ebook');
    const course_details_key = is_video_course ? 'video_course_details' : 'ebook_course_details';

    const folder_data = useMemo(() => processFolderData(), [processFolderData]);

    const toggleModalScreen = (folder_ds) => {
        setSelectFolderDs(folder_ds);
    }

    const handleSetFilteredData = useCallback((data) => {
        setSearchFilterData(data);
    }, []);

    useEffect(() => {
        // This code is written to check whether we need to open the list screen and play video/open pdf. This case implies that user navigates here from URL
        const course_id = getParamValueOrPathNameFromMwebURL(is_video_course ? 'vdco_id' : 'ebco_id');
        const data_id = getParamValueOrPathNameFromMwebURL(is_video_course ? 'video_id' : 'ebook_id');
        if (course_id && data_id) {
            if (`${course_api_response[course_details_key][0]}` === course_id) {
                // Filtering the list data based on received id
                const course_list_data = course_api_response[course_details_key][6].filter(data => `${data[0]}` === data_id);
                // Filtering folder data based on folder id present in course_list_data
                const folder_data = Object.entries(course_api_response.folder_details).filter(data => data[0] === `${is_video_course ? course_list_data[0][6] : course_list_data[0][3]}`);
                toggleModalScreen(folder_data[0]);
            }
        }
    }, [course_api_response, course_details_key, is_video_course])

    return (
        <>
            <div className="row h-100">
                <div className="col-12">
                    <div className={`row ${search_filter_data?.length === 0 ? 'h-100 flex-grow-1' : ''}`}
style={{ margin: '0.7em 0.2em' }}>
                        {processFolderData().length > 1 
                            ? <Search data_to_be_filtered={folder_data} setFilteredData={handleSetFilteredData} is_folder_screen={true} search_placeholder={t('courses.search_placeholder.folder')} />
                            : null
                        }       
                        {search_filter_data.map(({folder_ds}) => {
                            return (
                                <div className='col-12 col-md-6 col-sm-6' key={folder_ds[0]}>
                                    <Card className={styles.parent_cards} onClick={() => { toggleModalScreen(folder_ds) }}>
                                        <Card.Body style={{ padding: '0.2rem' }}>
                                            <div className="row">
                                                <div className='col-2 m-auto'>
                                                    <img loading='lazy' src={is_video_course ? images['video_img.svg'] : images['elib_img.svg']} alt='img' />
                                                </div>
                                                <div className="col-8 d-flex flex-column" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                                                    <span className={`${styles.parent_cards_section}`} style={{ fontWeight: '500', fontSize: '0.9em', ...overflow_multiline_text_style }}>{folder_ds[1]}</span>
                                                    <span className={`${styles.parent_cards_section}`} style={{ color: 'rgb(159, 29, 29)', fontWeight: '400', fontSize: '0.85em' }}>
                                                        {course_api_response[course_details_key][6].filter(data =>  data[data_index ] === (+folder_ds[0])).length}&nbsp;
                                                        {course_api_response[course_details_key][6].filter(data => data[data_index] === (+folder_ds[0])).length > 1
                                                            ? course_feature_ui_name + 's'
                                                            : course_feature_ui_name
                                                        }
                                                    </span>
                                                </div>
                                                <div className="col-2 d-flex justify-content-end">
                                                    <img style={{ width: '1.8em', transform: i18n.language === 'ar' ? 'rotate(180deg)' : '' }} src={video_arrow} alt='video-arrow' />
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
            {select_folder_ds !== null
                ? <Modal show={select_folder_ds !== null} fullscreen={true}>
                    <Modal.Header style={{ ...custom_modal_styles.modal_header }}>
                        <MdArrowBackIosNew onClick={() => { toggleModalScreen(null) }}></MdArrowBackIosNew>
                        <div style={{ fontWeight: '600' }}>{select_folder_ds[1]}</div>
                    </Modal.Header>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        {is_video_course
                            ? <VideosListScreenBase paymentSuccessCallback={paymentSuccessCallback} video_course_api_response={course_api_response} folder_id={+select_folder_ds[0]} />
                            : <ELibraryListScreenBase paymentSuccessCallback={paymentSuccessCallback} elibrary_course_api_response={course_api_response[course_details_key]} folder_id={+select_folder_ds[0]} allow_e_books_download={course_api_response.allow_e_books_download}/>
                        }
                    </Modal.Body>
                </Modal>
                : null
            }
        </>
    )
}

export default ParentFolderScreen