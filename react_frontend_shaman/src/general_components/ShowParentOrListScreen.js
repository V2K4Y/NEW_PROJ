import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from './EGBackArrow';
import ParentFolderScreen from './parent_folder_screen/ParentFolderScreen';
import VideosListScreenBase from '../l2_page/video_course_feature/video_list_section/VideoListScreenBase';
import { custom_modal_styles } from '../Constant';
import ELibraryListScreenBase from '../l2_page/elibrary_feature/elibrary_list_section/ELibraryListScreenBase';

const ShowParentOrListScreenModal = ({ course_api_response, is_video_course, hideModal, paymentSuccessCallback }) => {

    return (
        <>
            {course_api_response !== null
                ? <Modal show={true} fullscreen={true}>
                    <Modal.Header style={{ ...custom_modal_styles.modal_header }}>
                        <MdArrowBackIosNew onClick={() => hideModal()}></MdArrowBackIosNew>
                        <div style={{ fontWeight: '600' }}>{is_video_course ? course_api_response.video_course_details[1] : course_api_response.ebook_course_details[1]}</div>
                    </Modal.Header>
                    <Modal.Body style={custom_modal_styles.modal_body}>
                        {(course_api_response.folder_details !== undefined)
                            ? <ParentFolderScreen course_api_response={course_api_response} is_video_course={is_video_course} paymentSuccessCallback={paymentSuccessCallback} />
                            : is_video_course
                                ? <VideosListScreenBase paymentSuccessCallback={paymentSuccessCallback} video_course_api_response={course_api_response} folder_id={null} />
                                : <ELibraryListScreenBase paymentSuccessCallback={paymentSuccessCallback} elibrary_course_api_response={course_api_response.ebook_course_details} folder_id={null} allow_e_books_download={course_api_response.allow_e_books_download} />
                        }
                    </Modal.Body>
                </Modal>
                : null
            }
        </>
    )
}

export default ShowParentOrListScreenModal